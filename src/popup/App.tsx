// 弹出主页面应用入口组件（任务 1：静态骨架）
// 布局依据：docs/layouts/示意图-弹出主页面.md
import React from 'react'
import TranslateButton from './components/TranslateButton'
import ResultView from './components/ResultView'

// 静态占位文案，后续任务接入真实逻辑
const STATUS_IDLE = '状态：等待翻译'

const App: React.FC = () => {
  return (
    <div className="app">
      {/* 2.1 标题栏：插件名 + 设置入口（设置面板见任务 4） */}
      <header className="app-header">
        <span className="app-title">网页翻译</span>
        <button type="button" className="icon-button" title="设置">
          ⚙
        </button>
      </header>

      {/* 2.2 操作区：一键翻译（核心动作，逻辑见任务 2 起） */}
      <div className="action-area">
        <TranslateButton />
      </div>

      {/* 2.3 状态区：流程状态提示 */}
      <div className="status-bar">{STATUS_IDLE}</div>

      {/* 2.4 结果展示区：初始态占位 */}
      <main className="result-area">
        <ResultView />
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
