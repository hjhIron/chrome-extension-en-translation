// 公共格式化工具（输出模板定义，Popup 与 Background 共用）
import type { ArticleResult } from './types'

/** 拼装译文头部（需求 3.7 输出模板）：文章标题 + 作者 + 原文链接 */
export function buildTranslationHeader(article: ArticleResult): string {
  return [
    `# ${article.title}`,
    '',
    `> **作者**:${article.author || '未知'}`,
    `> **原文链接**:${article.url}`,
    '',
  ].join('\n')
}
