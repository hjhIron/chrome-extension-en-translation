// 常量定义：存储键名、默认配置
import type { ModelConfig } from './types'

/** 最近一次翻译结果的存储键名 */
export const STORAGE_KEY_RESULT = 'lastTranslationResult'

/** 模型配置的存储键名 */
export const STORAGE_KEY_CONFIG = 'modelConfig'

/** 默认模型名（Qwen） */
export const DEFAULT_MODEL = 'qwen-plus'

/** 默认 Base URL（阿里云百炼 DashScope OpenAI 兼容模式端点） */
export const DEFAULT_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1'

/** 默认模型配置 */
export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  apiKey: '',
  model: DEFAULT_MODEL,
  baseURL: DEFAULT_BASE_URL,
}
