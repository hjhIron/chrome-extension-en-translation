// 弹出主页面应用入口组件（任务 2：接入三端消息链路与状态区提示）
// 布局依据：docs/layouts/示意图-弹出主页面.md
import React, { useState } from 'react'
import { MSG_EXTRACT_START } from '../shared/messages'
import type { MessageResponse } from '../shared/messages'
import type { ArticleResult } from '../shared/types'
import TranslateButton from './components/TranslateButton'
import ResultView from './components/ResultView'

const STATUS_IDLE = '状态：等待翻译'
const STATUS_EXTRACTING = '状态：正在提取文章内容…'

const App: React.FC = () => {
  // 状态区文案（布局 2.3），isError 控制错误样式
  const [statusText, setStatusText] = useState(STATUS_IDLE)
  const [isError, setIsError] = useState(false)
  const [isExtracting, setIsExtracting] = useState(false)
  // 提取出的原文 Markdown（任务 3：结果区预览）
  const [previewMarkdown, setPreviewMarkdown] = useState('')

  /** 一键翻译：请求 Background → Content Script 提取正文 */
  const handleTranslate = async () => {
    setIsExtracting(true)
    setIsError(false)
    setStatusText(STATUS_EXTRACTING)

    try {
      const response = (await chrome.runtime.sendMessage({
        type: MSG_EXTRACT_START,
      })) as MessageResponse<ArticleResult> | undefined

      if (response?.ok) {
        setPreviewMarkdown(response.data.markdown)
        setStatusText(`状态：提取完成 - ${response.data.title}`)
      } else {
        setPreviewMarkdown('')
        setIsError(true)
        setStatusText(`状态：❌ ${response?.error ?? '提取失败'}`)
      }
    } catch {
      setIsError(true)
      setStatusText('状态：❌ 与后台通信失败')
    } finally {
      setIsExtracting(false)
    }
  }

  return (
    <div className="app">
      {/* 2.1 标题栏：插件名 + 设置入口（设置面板见任务 4） */}
      <header className="app-header">
        <span className="app-title">网页翻译</span>
        <button type="button" className="icon-button" title="设置">
          ⚙
        </button>
      </header>

      {/* 2.2 操作区：一键翻译（核心动作） */}
      <div className="action-area">
        <TranslateButton onClick={handleTranslate} disabled={isExtracting} />
      </div>

      {/* 2.3 状态区：流程状态提示 */}
      <div className={isError ? 'status-bar status-error' : 'status-bar'}>
        {statusText}
      </div>

      {/* 2.4 结果展示区：原文 Markdown 预览（任务 3） */}
      <main className="result-area">
        <ResultView markdown={previewMarkdown} />
      </main>

      {/* 2.5 底部操作栏：下载 / 复制 / 主题（置灰占位，启用见任务 7、8） */}
      <footer className="action-bar">
        <button type="button" className="bar-button" disabled>
          ⬇ 下载 .md
        </button>
        <button type="button" className="bar-button" disabled>
          📋 复制
        </button>
        <button type="button" className="bar-button" disabled>
          🎨 主题
        </button>
      </footer>
    </div>
  )
}

export default App
