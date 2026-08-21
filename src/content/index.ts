// 内容脚本入口：监听消息，执行正文提取（任务 2：占位实现；真实提取见任务 3）
import { MSG_EXTRACT_CONTENT } from '../shared/messages'
import type { ExtractContentMessage, MessageResponse } from '../shared/messages'
import type { ArticleResult } from '../shared/types'

chrome.runtime.onMessage.addListener(
  (message: ExtractContentMessage, _sender, sendResponse) => {
    if (message.type !== MSG_EXTRACT_CONTENT) {
      return
    }

    // 占位实现：仅返回页面标题，用于验证三端消息链路（任务 3 替换为真实提取）
    const placeholder: ArticleResult = {
      title: document.title,
      author: '',
      url: window.location.href,
      markdown: '',
    }

    const response: MessageResponse<ArticleResult> = { ok: true, data: placeholder }
    sendResponse(response)
  },
)
