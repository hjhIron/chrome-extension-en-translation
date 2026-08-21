// 结果展示区（任务 1：初始态占位；打字机输出见任务 6，md-wx 渲染见任务 7）
import React from 'react'

const ResultView: React.FC = () => {
  return (
    <div className="result-empty">
      <p>（暂无翻译结果）</p>
      <p className="result-empty-hint">点击「一键翻译」开始</p>
    </div>
  )
}

export default ResultView
