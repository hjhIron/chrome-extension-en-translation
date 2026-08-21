// 后台 Service Worker：消息路由中心（任务 2：转发提取请求；任务 5：翻译流式调用）
import {
  MSG_EXTRACT_START,
  MSG_EXTRACT_CONTENT,
  MSG_TRANSLATE_START,
  MSG_TRANSLATE_DONE,
  MSG_TRANSLATE_ERROR,
} from '../shared/messages'
import type { MessageResponse, TranslateStartMessage } from '../shared/messages'
import type { ArticleResult } from '../shared/types'
import { loadModelConfig, validateConfig, translateArticle } from './translator'

/** 将提取请求转发给当前活动标签页的 Content Script，并返回其结果 */
async function handleExtractRequest(): Promise<MessageResponse<ArticleResult>> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })

  if (!tab?.id) {
    return { ok: false, error: '无法获取当前标签页' }
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: MSG_EXTRACT_CONTENT })
    return response as MessageResponse<ArticleResult>
  } catch {
    return { ok: false, error: '当前页面不支持注入内容脚本（如浏览器内部页面）' }
  }
}

/** 处理翻译请求：先校验配置，未配置时立即返回明确错误；通过后异步执行流式翻译 */
async function handleTranslateRequest(
  message: TranslateStartMessage,
): Promise<MessageResponse<null>> {
  const config = await loadModelConfig()

  const invalidReason = validateConfig(config)
  if (invalidReason) {
    return { ok: false, error: invalidReason }
  }

  // 校验通过：异步执行翻译，分片 / DONE / ERROR 均通过广播推送，不阻塞本响应
  void (async () => {
    try {
      await translateArticle(message.article)
      await chrome.runtime.sendMessage({ type: MSG_TRANSLATE_DONE }).catch(() => {})
    } catch (error) {
      const errorText = error instanceof Error ? error.message : '翻译失败'
      await chrome.runtime
        .sendMessage({ type: MSG_TRANSLATE_ERROR, error: errorText })
        .catch(() => {})
    }
  })()

  return { ok: true, data: null }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === MSG_EXTRACT_START) {
    // MV3 下异步响应须显式保持消息通道
    handleExtractRequest().then(sendResponse)
    return true
  }

  if (message.type === MSG_TRANSLATE_START) {
    handleTranslateRequest(message).then(sendResponse)
    return true
  }
})

// 点击工具栏图标直接打开右侧面板（替代原 Popup 弹窗，任务：popup 改右侧面板）
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
