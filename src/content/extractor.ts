// 正文提取 + Markdown 转换（核心模块）
// 流程：克隆 DOM → 图片预处理 → Readability 提取正文与元数据 → Turndown 转 Markdown
import { Readability } from '@mozilla/readability'
import TurndownService from 'turndown'
import type { ArticleResult } from '../shared/types'

/** 提取结果：成功携带 ArticleResult，失败携带错误信息 */
export type ExtractOutcome =
  | { ok: true; data: ArticleResult }
  | { ok: false; error: string }

/** 图片懒加载属性列表，用于兜底取真实地址 */
const LAZY_SRC_ATTRIBUTES = ['data-src', 'data-original', 'data-lazy-src']

/**
 * 图片预处理（在克隆文档上执行）：
 * 1. 从 data-src 等懒加载属性兜底取真实地址并写入 src；
 * 2. src 为相对路径时基于当前页面 URL 补全为绝对地址。
 */
function normalizeImages(doc: Document): void {
  doc.querySelectorAll('img').forEach((img) => {
    let src = img.getAttribute('src') ?? ''

    // 懒加载兜底：取第一个存在的懒加载属性
    if (!src) {
      for (const attr of LAZY_SRC_ATTRIBUTES) {
        const lazySrc = img.getAttribute(attr)
        if (lazySrc) {
          src = lazySrc
          break
        }
      }
    }

    // srcset 兜底：取第一个候选地址（兼容 src 缺失的情况）
    if (!src) {
      const srcset = img.getAttribute('srcset')
      const firstCandidate = srcset?.split(',')[0]?.trim().split(' ')[0]
      if (firstCandidate) {
        src = firstCandidate
      }
    }

    if (src) {
      // 相对路径基于当前页面 URL 补全为绝对地址
      img.setAttribute('src', new URL(src, window.location.href).href)
    }
  })
}

/** 构建 Turndown 实例：保留标题层级、列表、引用、代码块、图片等结构 */
function createTurndown(): TurndownService {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
  })

  // 图片规则：转换为 Markdown 图片格式 ![alt](src)，src 使用已补全的绝对地址
  turndown.addRule('image', {
    filter: 'img',
    replacement: (_content, node) => {
      const img = node as HTMLImageElement
      const alt = img.getAttribute('alt') ?? ''
      const src = img.getAttribute('src') ?? ''
      return src ? `![${alt}](${src})` : ''
    },
  })

  return turndown
}

/**
 * 提取当前页面主要文章内容并转换为 Markdown。
 * 无法识别正文（如非文章类页面）时返回错误。
 */
export function extractArticle(): ExtractOutcome {
  // 克隆文档副本，避免 Readability 修改页面原 DOM
  const documentClone = document.cloneNode(true) as Document
  normalizeImages(documentClone)

  const article = new Readability(documentClone).parse()

  // 未识别到有效正文：直接返回错误，终止后续流程
  if (!article || !article.content || !article.textContent?.trim()) {
    return { ok: false, error: '无法识别文章内容，请确认当前页面为文章页面' }
  }

  const markdown = createTurndown().turndown(article.content)

  if (!markdown.trim()) {
    return { ok: false, error: '无法识别文章内容，请确认当前页面为文章页面' }
  }

  return {
    ok: true,
    data: {
      title: article.title?.trim() || document.title.trim() || '未知',
      author: (article.byline ?? '').replace(/^By\s+/i, '').trim(),
      url: window.location.href,
      markdown,
    },
  }
}
