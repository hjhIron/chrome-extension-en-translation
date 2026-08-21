// 结果展示区（任务 3：原文 Markdown 预览；打字机输出见任务 6，md-wx 渲染见任务 7）
import React from 'react'

interface ResultViewProps {
  /** 待展示的 Markdown 内容（任务 3 阶段为提取的原文预览） */
  markdown?: string
}

const ResultView: React.FC<ResultViewProps> = ({ markdown }) => {
  // 有内容时展示 Markdown 预览，否则展示空状态（布局 2.4 初始态）
  if (markdown) {
    return (
      <pre className="result-preview">{markdown}</pre>
    )
  }

  return (
    <div className="result-empty">
      <p>（暂无翻译结果）</p>
      <p className="result-empty-hint">点击「一键翻译」开始</p>
    </div>
  )
}

export default ResultView
