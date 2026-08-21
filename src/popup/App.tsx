// 弹出主页面应用入口组件（任务 4：设置面板视图切换；任务 6：打字机流式输出；任务 7：md-wx 完整渲染；任务 9：最近一次结果持久化）
// 布局依据：docs/layouts/示意图-弹出主页面.md、docs/layouts/示意图-设置面板.md
import React, { useEffect, useRef, useState } from 'react'
import type { ThemeType } from 'md-wx'
import { STORAGE_KEY_RESULT } from '../shared/constants'
import {
  MSG_EXTRACT_START,
  MSG_TRANSLATE_START,
  MSG_TRANSLATE_CHUNK,
  MSG_TRANSLATE_DONE,
  MSG_TRANSLATE_ERROR,
} from '../shared/messages'
import type { ExtensionMessage, MessageResponse } from '../shared/messages'
import type { ArticleResult, TranslationResult } from '../shared/types'
import TranslateButton from './components/TranslateButton'
import ResultView from './components/ResultView'
import SettingsPanel from './components/SettingsPanel'

const STATUS_IDLE = '状态：等待翻译'
const STATUS_EXTRACTING = '状态：正在提取文章内容…'
const STATUS_TRANSLATING_PREFIX = '状态：正在翻译，已输出'
const STATUS_DONE = '状态：翻译完成'
const STATUS_SAVED = '状态：配置已保存'
const STATUS_COPIED = '状态：已复制到剪贴板'
const STATUS_DOWNLOAD_PREFIX = '状态：已下载'
const STATUS_LOADED_LAST = '状态：已加载最近一次翻译结果'

/** md-wx 内置 5 种主题（布局 2.5「🎨 主题」循环切换） */
const THEMES: ThemeType[] = ['minimal', 'sakura', 'forest', 'ocean', 'sunset']

/** 从译文 Markdown 解析文章标题（头部首行为 `# 标题`） */
function extractTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : ''
}

/** 清洗非法文件名字符，生成安全的下载文件名 */
function sanitizeFileName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return cleaned || 'translation'
}

/** 当前视图：主页面或设置面板 */
type View = 'home' | 'settings'

/** 拼装译文头部（需求 3.7 输出模板）：文章标题 + 作者 + 原文链接（随翻译开始即展示） */
function buildTranslationHeader(article: ArticleResult): string {
  return [
    `# ${article.title}`,
    '',
    `> **作者**:${article.author || '未知'}`,
    `> **原文链接**:${article.url}`,
    '',
  ].join('\n')
}

const App: React.FC = () => {
  const [view, setView] = useState<View>('home')

  // 状态区文案（布局 2.3），isError 控制错误样式
  const [statusText, setStatusText] = useState(STATUS_IDLE)
  const [isError, setIsError] = useState(false)
  // 提取或翻译进行中：禁用按钮并显示「翻译中…」
  const [isBusy, setIsBusy] = useState(false)
  // 结果展示区内容：原文预览（提取后）或流式译文（翻译中 / 完成）
  const [resultMarkdown, setResultMarkdown] = useState('')
  // 翻译是否完成：完成后用 md-wx 富文本渲染（任务 7）
  const [isCompleted, setIsCompleted] = useState(false)
  // md-wx 当前主题（任务 7：底部「🎨 主题」循环切换）
  const [theme, setTheme] = useState<ThemeType>('minimal')

  // 翻译中已输出的字数（状态区实时计数）
  const outputCharsRef = useRef(0)
  // 完整译文（头部 + 流式正文），供 DONE 时持久化
  const translatedTextRef = useRef('')
  // 当前翻译的文章元数据（持久化记录用）
  const articleRef = useRef<ArticleResult | null>(null)

  /** 打开插件时读取最近一次翻译结果并展示（布局 3：交互流程、任务 9） */
  useEffect(() => {
    void chrome.storage.local
      .get(STORAGE_KEY_RESULT)
      .then((stored) => {
        const record = stored[STORAGE_KEY_RESULT] as TranslationResult | undefined
        if (record?.markdown) {
          translatedTextRef.current = record.markdown
          setResultMarkdown(record.markdown)
          setIsCompleted(true)
          setStatusText(STATUS_LOADED_LAST)
        }
      })
      .catch(() => {
        // 读取失败保持空状态提示
      })
  }, [])

  /** 监听 Background 广播的翻译分片 / 完成 / 失败消息（任务 6：打字机输出） */
  useEffect(() => {
    const listener = (message: ExtensionMessage) => {
      if (message.type === MSG_TRANSLATE_CHUNK) {
        // 实时追加分片，形成打字机效果
        outputCharsRef.current += message.chunk.length
        translatedTextRef.current += message.chunk
        setResultMarkdown(translatedTextRef.current)
        setStatusText(`${STATUS_TRANSLATING_PREFIX} ${outputCharsRef.current} 字`)
      } else if (message.type === MSG_TRANSLATE_DONE) {
        setIsBusy(false)
        setIsCompleted(true)
        setStatusText(STATUS_DONE)
        // 翻译完成：将最近一次结果写入本地存储（单键覆盖，无历史，任务 9）
        const article = articleRef.current
        if (article) {
          const record: TranslationResult = {
            title: article.title,
            author: article.author,
            url: article.url,
            markdown: translatedTextRef.current,
            updatedAt: Date.now(),
          }
          void chrome.storage.local.set({ [STORAGE_KEY_RESULT]: record }).catch(() => {})
        }
      } else if (message.type === MSG_TRANSLATE_ERROR) {
        setIsBusy(false)
        setIsError(true)
        setStatusText(`状态：❌ ${message.error}`)
      }
    }

    chrome.runtime.onMessage.addListener(listener)
    return () => {
      chrome.runtime.onMessage.removeListener(listener)
    }
  }, [])

  /** 一键翻译：提取正文 → 请求 Background 流式翻译（布局 2.2） */
  const handleTranslate = async () => {
    setIsBusy(true)
    setIsError(false)
    setIsCompleted(false)
    setStatusText(STATUS_EXTRACTING)

    // 第一步：请求 Background 提取当前页面正文
    let article: ArticleResult
    try {
      const extractResponse = (await chrome.runtime.sendMessage({
        type: MSG_EXTRACT_START,
      })) as MessageResponse<ArticleResult> | undefined

      if (!extractResponse?.ok) {
        setResultMarkdown('')
        setIsError(true)
        setStatusText(`状态：❌ ${extractResponse?.error ?? '提取失败'}`)
        setIsBusy(false)
        return
      }
      article = extractResponse.data
    } catch {
      setResultMarkdown('')
      setIsError(true)
      setStatusText('状态：❌ 与后台通信失败')
      setIsBusy(false)
      return
    }

    // 提取成功：记录文章元数据，先展示原文预览，作为翻译未启动前的兜底
    articleRef.current = article
    setResultMarkdown(article.markdown)

    // 第二步：请求 Background 开始流式翻译（翻译中保持禁用按钮，分片到达后打字机输出）
    try {
      const translateResponse = (await chrome.runtime.sendMessage({
        type: MSG_TRANSLATE_START,
        article,
      })) as MessageResponse<null> | undefined

      if (translateResponse?.ok) {
        // 翻译已受理：重置字数计数，立即展示元信息头部，正文随分片追加
        outputCharsRef.current = 0
        translatedTextRef.current = buildTranslationHeader(article)
        setResultMarkdown(translatedTextRef.current)
        setStatusText(`${STATUS_TRANSLATING_PREFIX} 0 字`)
      } else {
        // 翻译未受理（如未配置 API Key）：保留原文预览并提示错误
        setIsError(true)
        setStatusText(`状态：❌ ${translateResponse?.error ?? '翻译启动失败'}`)
        setIsBusy(false)
      }
    } catch {
      setIsError(true)
      setStatusText('状态：❌ 与后台通信失败')
      setIsBusy(false)
    }
  }

  /** 设置面板保存成功：返回主页面并提示 */
  const handleSettingsSaved = () => {
    setView('home')
    setIsError(false)
    setStatusText(STATUS_SAVED)
  }

  /** 底部「🎨 主题」：循环切换 md-wx 内置 5 种主题（布局 2.5） */
  const handleThemeCycle = () => {
    setTheme((prev) => {
      const index = THEMES.indexOf(prev)
      return THEMES[(index + 1) % THEMES.length]
    })
  }

  /** 底部「📋 复制」：复制最终译文 Markdown 到剪贴板（布局 2.5） */
  const handleCopy = async () => {
    if (!resultMarkdown) {
      return
    }
    try {
      await navigator.clipboard.writeText(resultMarkdown)
      setIsError(false)
      setStatusText(STATUS_COPIED)
    } catch {
      setIsError(true)
      setStatusText('状态：❌ 复制失败')
    }
  }

  /** md-wx 内置复制按钮的回调（任务 7） */
  const handleMdWxCopy = (success: boolean) => {
    if (success) {
      setIsError(false)
      setStatusText(STATUS_COPIED)
    } else {
      setIsError(true)
      setStatusText('状态：❌ 复制失败')
    }
  }

  /** 底部「⬇ 下载 .md」：将最终译文下载为 .md 文件（布局 2.5、任务 8） */
  const handleDownload = () => {
    if (!resultMarkdown) {
      return
    }
    const title = extractTitle(resultMarkdown)
    const fileName = `${sanitizeFileName(title)}.md`
    const blob = new Blob([resultMarkdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setIsError(false)
    setStatusText(`${STATUS_DOWNLOAD_PREFIX} ${fileName}`)
  }

  // 设置面板视图（布局：示意图-设置面板.md）
  if (view === 'settings') {
    return <SettingsPanel onSaved={handleSettingsSaved} onBack={() => setView('home')} />
  }

  // 主页面视图（布局：示意图-弹出主页面.md）
  return (
    <div className="app">
      {/* 2.1 标题栏：插件名 + 设置入口 */}
      <header className="app-header">
        <span className="app-title">网页翻译</span>
        <button
          type="button"
          className="icon-button"
          title="设置"
          onClick={() => setView('settings')}
        >
          ⚙
        </button>
      </header>

      {/* 2.2 操作区：一键翻译（翻译中禁用并显示「翻译中…」） */}
      <div className="action-area">
        <TranslateButton
          onClick={handleTranslate}
          disabled={isBusy}
          label={isBusy ? '翻译中…' : '一键翻译'}
        />
      </div>

      {/* 2.3 状态区：流程状态提示 */}
      <div className={isError ? 'status-bar status-error' : 'status-bar'}>
        {statusText}
      </div>

      {/* 2.4 结果展示区：原文预览 / 打字机流式译文 / md-wx 完整渲染（任务 6、7） */}
      <main className="result-area">
        <ResultView
          markdown={resultMarkdown}
          rendered={isCompleted}
          theme={theme}
          onThemeChange={setTheme}
          onCopy={handleMdWxCopy}
        />
      </main>

      {/* 2.5 底部操作栏：下载（任务 8）/ 复制、主题（任务 7） */}
      <footer className="action-bar">
        <button
          type="button"
          className="bar-button"
          onClick={handleDownload}
          disabled={!resultMarkdown}
        >
          ⬇ 下载 .md
        </button>
        <button
          type="button"
          className="bar-button"
          onClick={handleCopy}
          disabled={!resultMarkdown}
        >
          📋 复制
        </button>
        <button
          type="button"
          className="bar-button"
          onClick={handleThemeCycle}
          disabled={!resultMarkdown}
        >
          🎨 主题
        </button>
      </footer>
    </div>
  )
}

export default App
