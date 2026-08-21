// 后台 Service Worker：消息路由中心（任务 2：转发提取请求；翻译调用见任务 5）
import { MSG_EXTRACT_START, MSG_EXTRACT_CONTENT } from '../shared/messages'
import type { MessageResponse } from '../shared/messages'
import type { ArticleResult } from '../shared/types'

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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== MSG_EXTRACT_START) {
    return
  }

  // MV3 下异步响应须显式保持消息通道
  handleExtractRequest().then(sendResponse)
  return true
})
