// 公共类型定义（跨 background / content / sidepanel 三端共享）

/** 文章提取结果（Content Script 提取后输出） */
export interface ArticleResult {
  /** 文章标题 */
  title: string
  /** 作者（无法获取时为空字符串） */
  author: string
  /** 原始文章 URL */
  url: string
  /** 提取并转换后的 Markdown 原文 */
  markdown: string
}

/** 翻译结果（本地持久化最近一次的记录结构） */
export interface TranslationResult {
  /** 文章标题 */
  title: string
  /** 作者 */
  author: string
  /** 原始文章 URL */
  url: string
  /** 翻译后的 Markdown 内容 */
  markdown: string
  /** 更新时间戳（毫秒） */
  updatedAt: number
}

/** 模型配置（用户在设置面板填写） */
export interface ModelConfig {
  /** API Key */
  apiKey: string
  /** 模型名 */
  model: string
  /** OpenAI 兼容接口 Base URL */
  baseURL: string
}
