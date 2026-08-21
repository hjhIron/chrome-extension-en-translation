// 内容脚本入口：监听消息，执行正文提取
import { MSG_EXTRACT_CONTENT } from '../shared/messages'
import type { ExtractContentMessage } from '../shared/messages'
import { extractArticle } from './extractor'

chrome.runtime.onMessage.addListener(
  (message: ExtractContentMessage, _sender, sendResponse) => {
    if (message.type !== MSG_EXTRACT_CONTENT) {
      return
    }

    // 真实提取：克隆 DOM → Readability → Turndown（见 extractor.ts）
    sendResponse(extractArticle())
  },
)
