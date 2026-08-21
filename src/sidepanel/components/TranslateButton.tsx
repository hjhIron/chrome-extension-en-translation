// 一键翻译按钮（任务 2：点击触发提取请求；任务 6：翻译中显示「翻译中…」并禁用）
import React from 'react'

interface TranslateButtonProps {
  /** 点击回调 */
  onClick: () => void
  /** 提取或翻译进行中是否禁用 */
  disabled?: boolean
  /** 按钮文案（翻译中显示「翻译中…」） */
  label?: string
}

const TranslateButton: React.FC<TranslateButtonProps> = ({
  onClick,
  disabled,
  label = '一键翻译',
}) => {
  return (
    <button
      type="button"
      className="translate-button"
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  )
}

export default TranslateButton
