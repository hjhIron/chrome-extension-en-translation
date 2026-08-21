// 一键翻译按钮（任务 2：点击触发提取请求；「翻译中…」状态见任务 6）
import React from 'react'

interface TranslateButtonProps {
  /** 点击回调 */
  onClick: () => void
  /** 提取进行中是否禁用 */
  disabled?: boolean
}

const TranslateButton: React.FC<TranslateButtonProps> = ({ onClick, disabled }) => {
  return (
    <button
      type="button"
      className="translate-button"
      onClick={onClick}
      disabled={disabled}
    >
      一键翻译
    </button>
  )
}

export default TranslateButton
