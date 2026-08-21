// 消息协议定义（侧边栏 ↔ Background ↔ Content Script 统一使用，禁止散落字符串）
import type { ArticleResult } from './types'

/** 消息类型常量（语义化前缀） */
export const MSG_EXTRACT_START = 'EXTRACT_START'
export const MSG_EXTRACT_CONTENT = 'EXTRACT_CONTENT'
export const MSG_TRANSLATE_START = 'TRANSLATE_START'
export const MSG_TRANSLATE_CHUNK = 'TRANSLATE_CHUNK'
export const MSG_TRANSLATE_DONE = 'TRANSLATE_DONE'
export const MSG_TRANSLATE_ERROR = 'TRANSLATE_ERROR'

/** 侧边栏 → Background：请求提取当前页面正文 */
export type ExtractStartMessage = {
  type: typeof MSG_EXTRACT_START
}

/** Background → Content Script：执行正文提取 */
export type ExtractContentMessage = {
  type: typeof MSG_EXTRACT_CONTENT
}

/** 侧边栏 → Background：请求开始翻译（携带提取结果） */
export type TranslateStartMessage = {
  type: typeof MSG_TRANSLATE_START
  article: ArticleResult
}

/** Background → 侧边栏：翻译流式分片 */
export type TranslateChunkMessage = {
  type: typeof MSG_TRANSLATE_CHUNK
  chunk: string
}

/** Background → 侧边栏：翻译完成 */
export type TranslateDoneMessage = {
  type: typeof MSG_TRANSLATE_DONE
}

/** Background → 侧边栏：翻译失败 */
export type TranslateErrorMessage = {
  type: typeof MSG_TRANSLATE_ERROR
  error: string
}

/** 全部消息类型联合 */
export type ExtensionMessage =
  | ExtractStartMessage
  | ExtractContentMessage
  | TranslateStartMessage
  | TranslateChunkMessage
  | TranslateDoneMessage
  | TranslateErrorMessage

/** 统一响应包装：成功或失败 */
export type MessageResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string }
