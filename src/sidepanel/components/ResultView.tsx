// 结果展示区（任务 3：原文 Markdown 预览；任务 6：打字机输出；任务 7：md-wx 完整渲染）
import React from 'react'
import { MarkdownRenderer } from 'md-wx'
import type { ThemeType } from 'md-wx'

interface ResultViewProps {
  /** 待展示的 Markdown 内容 */
  markdown?: string
  /** 完成态：使用 md-wx 富文本渲染（布局 2.4 完成态） */
  rendered?: boolean
  /** md-wx 主题（仅完成态生效） */
  theme?: ThemeType
  /** md-wx 主题切换回调 */
  onThemeChange?: (themeId: ThemeType) => void
  /** md-wx 复制回调（成功/失败） */
  onCopy?: (success: boolean) => void
}

const ResultView: React.FC<ResultViewProps> = ({
  markdown,
  rendered,
  theme = 'minimal',
  onThemeChange,
  onCopy,
}) => {
  // 无内容：空状态提示（布局 2.4 初始态）
  if (!markdown) {
    return (
      <div className="result-empty">
        <p>（暂无翻译结果）</p>
        <p className="result-empty-hint">点击「一键翻译」开始</p>
      </div>
    )
  }

  // 翻译完成：md-wx 完整渲染（标题、引用块、图片、代码高亮，含主题切换与复制）
  if (rendered) {
    return (
      <MarkdownRenderer
        markdown={markdown}
        theme={theme}
        showSettings
        followSystemTheme={false}
        defaultViewMode="mobile"
        enableCopy
        enableThemeSwitch
        enableViewModeToggle
        onThemeChange={onThemeChange}
        onCopy={onCopy}
      />
    )
  }

  // 翻译中（打字机）/ 原文预览：Markdown 源码预览
  return <pre className="result-preview">{markdown}</pre>
}

export default ResultView
