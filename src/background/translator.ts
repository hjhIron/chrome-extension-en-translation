// 翻译模块（任务 5）：OpenAI 兼容接口流式调用，分片广播转发至 Popup；完成后持久化（任务 10）
import { STORAGE_KEY_CONFIG, STORAGE_KEY_RESULT, DEFAULT_MODEL_CONFIG } from '../shared/constants'
import type { ArticleResult, ModelConfig, TranslationResult } from '../shared/types'
import { MSG_TRANSLATE_CHUNK } from '../shared/messages'
import { buildTranslationHeader } from '../shared/format'

/** 单次输入长度阈值（字符），超过则执行首尾截断，避免超出模型上下文 */
const MAX_INPUT_CHARS = 15000
/** 截断时保留开头的比例 */
const HEAD_RATIO = 0.7
/** 截断时保留结尾的字符数 */
const TAIL_CHARS = 2000
/** 中间省略标记 */
const OMIT_MARK = '\n\n<!-- [原文中间内容过长已省略] -->\n\n'

/** 系统提示词：保留 Markdown 结构、遵循需求文档规定的输出模板 */
const SYSTEM_PROMPT = `你是一名专业的英文文章翻译助手，负责将用户提供的英文文章 Markdown 内容完整翻译为简体中文。

翻译要求：
1. 必须保留原文的 Markdown 结构：标题层级、段落、列表、引用、加粗、斜体、代码块、图片等格式保持不变。
2. 图片与链接的地址（URL）原样保留，不得修改。
3. 代码块中的代码内容不做翻译。
4. 译文需通顺自然，符合中文表达习惯；专业术语可保留英文原名，首次出现时用中文解释。
5. 译文必须完整，不得省略、总结或擅自增删内容。

输出要求：
- 只输出翻译后的正文 Markdown，不要输出文章标题、作者、原文链接等头部信息（这些由插件另行展示）。
- 不要输出任何多余的解释文字或前后缀。`

/** 从 chrome.storage.local 读取模型配置；未保存时使用默认配置 */
export async function loadModelConfig(): Promise<ModelConfig> {
  const stored = await chrome.storage.local.get(STORAGE_KEY_CONFIG)
  const saved = stored[STORAGE_KEY_CONFIG] as Partial<ModelConfig> | undefined

  if (!saved) {
    return DEFAULT_MODEL_CONFIG
  }

  return {
    apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : '',
    model:
      typeof saved.model === 'string' && saved.model.trim()
        ? saved.model.trim()
        : DEFAULT_MODEL_CONFIG.model,
    baseURL:
      typeof saved.baseURL === 'string' && saved.baseURL.trim()
        ? saved.baseURL.trim()
        : DEFAULT_MODEL_CONFIG.baseURL,
  }
}

/** 超长文章按「首尾截断」策略控制上下文；截断后仍超限则返回错误 */
function truncateMarkdown(markdown: string): { text: string; truncated: boolean } {
  if (markdown.length <= MAX_INPUT_CHARS) {
    return { text: markdown, truncated: false }
  }

  const head = markdown.slice(0, Math.floor(MAX_INPUT_CHARS * HEAD_RATIO))
  const tail = markdown.slice(-TAIL_CHARS)
  const text = `${head}${OMIT_MARK}${tail}`

  if (text.length > MAX_INPUT_CHARS) {
    throw new Error('文章过长，截断后仍超出模型可处理长度，无法翻译')
  }

  return { text, truncated: true }
}

/** 组装用户消息：元数据 + Markdown 原文 */
function buildUserMessage(article: ArticleResult, content: string, truncated: boolean): string {
  const lines = [
    `文章标题：${article.title}`,
    `作者：${article.author || '未知'}`,
    `原文链接：${article.url}`,
    '',
    '以下是英文原文（Markdown 格式），请完整翻译为简体中文：',
    '',
    content,
  ]

  if (truncated) {
    lines.splice(2, 0, '', '（原文过长，中间部分内容已省略，请基于保留的开头与结尾进行翻译）')
  }

  return lines.join('\n')
}

/** 逐行解析 SSE 流，产出增量文本（data 行，遇 [DONE] 结束） */
async function* readSSEStream(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    // 末段可能是不完整的一行，留待下次拼接
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) {
        continue
      }

      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') {
        return
      }

      try {
        const json = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>
        }
        const delta = json.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta.length > 0) {
          yield delta
        }
      } catch {
        // 忽略无法解析的异常行
      }
    }
  }
}

/** 校验配置是否可用于翻译；不可用时返回错误文案 */
export function validateConfig(config: ModelConfig): string | null {
  if (!config.apiKey.trim()) {
    return '未配置 API Key，请先在设置面板中填写'
  }
  if (!config.model.trim()) {
    return '未配置模型名，请先在设置面板中填写'
  }
  if (!config.baseURL.trim()) {
    return '未配置 Base URL，请先在设置面板中填写'
  }
  return null
}

/** 执行翻译：发起流式请求并把增量分片广播给 Popup */
export async function translateArticle(article: ArticleResult): Promise<void> {
  const config = await loadModelConfig()

  const invalidReason = validateConfig(config)
  if (invalidReason) {
    throw new Error(invalidReason)
  }

  const { text, truncated } = truncateMarkdown(article.markdown)
  const userMessage = buildUserMessage(article, text, truncated)
  // 去除 Base URL 末尾多余的斜杠，再拼接 chat/completions 路径
  const baseURL = config.baseURL.replace(/\/+$/, '')

  let response: Response
  try {
    response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
        stream: true,
      }),
    })
  } catch {
    throw new Error('无法连接模型服务，请检查网络或 Base URL 配置')
  }

  if (!response.ok) {
    let detail = ''
    try {
      detail = (await response.text()).slice(0, 300)
    } catch {
      // 忽略响应体读取失败
    }
    throw new Error(
      `模型服务返回错误（HTTP ${response.status}）${detail ? `：${detail}` : ''}`,
    )
  }

  if (!response.body) {
    throw new Error('模型服务未返回流式响应')
  }

  try {
    // 累积增量分片：一边广播给 Popup（打字机效果），一边拼装完整译文
    const chunks: string[] = []
    for await (const chunk of readSSEStream(response.body)) {
      chunks.push(chunk)
      // 广播分片；Popup 关闭等无接收端场景下忽略发送失败
      await chrome.runtime.sendMessage({ type: MSG_TRANSLATE_CHUNK, chunk }).catch(() => {})
    }

    // 翻译完成：将最近一次结果写入本地存储（单键覆盖，无历史，任务 9/10）
    // 即使 Popup 中途关闭，完整译文也已由 Background 持久化，下次打开仍可恢复
    const record: TranslationResult = {
      title: article.title,
      author: article.author,
      url: article.url,
      markdown: `${buildTranslationHeader(article)}${chunks.join('')}`,
      updatedAt: Date.now(),
    }
    await chrome.storage.local.set({ [STORAGE_KEY_RESULT]: record }).catch(() => {})
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : '流式响应解析失败')
  }
}
