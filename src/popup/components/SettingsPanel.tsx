// 设置面板（模型配置）——布局依据：docs/layouts/示意图-设置面板.md
import React, { useEffect, useState } from 'react'
import { STORAGE_KEY_CONFIG, DEFAULT_MODEL_CONFIG } from '../../shared/constants'
import type { ModelConfig } from '../../shared/types'

interface SettingsPanelProps {
  /** 返回主页面回调（保存成功后调用） */
  onSaved: () => void
  /** 返回主页面回调（放弃未保存改动） */
  onBack: () => void
}

/** 输入框校验错误信息 */
interface FieldErrors {
  apiKey?: string
  model?: string
  baseURL?: string
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ onSaved, onBack }) => {
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(DEFAULT_MODEL_CONFIG.model)
  const [baseURL, setBaseURL] = useState(DEFAULT_MODEL_CONFIG.baseURL)
  const [apiKeyVisible, setApiKeyVisible] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  // 进入面板时回填已保存的配置
  useEffect(() => {
    chrome.storage.local.get(STORAGE_KEY_CONFIG).then((result) => {
      const config = result[STORAGE_KEY_CONFIG] as ModelConfig | undefined
      if (config) {
        setApiKey(config.apiKey)
        setModel(config.model)
        setBaseURL(config.baseURL)
      }
    })
  }, [])

  /** 非空校验：缺失项在对应输入框下方提示 */
  const validate = (): boolean => {
    const nextErrors: FieldErrors = {
      apiKey: apiKey.trim() ? undefined : '请输入 API Key',
      model: model.trim() ? undefined : '请输入模型名',
      baseURL: baseURL.trim() ? undefined : '请输入 Base URL',
    }
    setErrors(nextErrors)
    return !nextErrors.apiKey && !nextErrors.model && !nextErrors.baseURL
  }

  /** 保存设置：校验通过后写入 chrome.storage.local 并返回主页面 */
  const handleSave = async () => {
    if (!validate()) {
      return
    }

    const config: ModelConfig = {
      apiKey: apiKey.trim(),
      model: model.trim(),
      baseURL: baseURL.trim(),
    }
    await chrome.storage.local.set({ [STORAGE_KEY_CONFIG]: config })
    onSaved()
  }

  return (
    <div className="settings-panel">
      {/* 2.1 标题栏：模型设置 + 返回 */}
      <header className="settings-header">
        <span className="settings-title">模型设置</span>
        <button type="button" className="icon-button" onClick={onBack} title="返回">
          ◀ 返回
        </button>
      </header>

      {/* 2.2 模型配置区：API Key / 模型名 / Base URL */}
      <div className="settings-fields">
        <div className="settings-field">
          <label className="settings-label" htmlFor="setting-api-key">
            API Key
          </label>
          <div className="settings-input-row">
            <input
              id="setting-api-key"
              className="settings-input"
              type={apiKeyVisible ? 'text' : 'password'}
              value={apiKey}
              placeholder="sk-…"
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button
              type="button"
              className="settings-toggle"
              onClick={() => setApiKeyVisible((v) => !v)}
            >
              {apiKeyVisible ? '隐藏' : '显示'}
            </button>
          </div>
          {errors.apiKey && <p className="settings-error">{errors.apiKey}</p>}
        </div>

        <div className="settings-field">
          <label className="settings-label" htmlFor="setting-model">
            模型名
          </label>
          <input
            id="setting-model"
            className="settings-input"
            type="text"
            value={model}
            placeholder="qwen-plus"
            onChange={(e) => setModel(e.target.value)}
          />
          {errors.model && <p className="settings-error">{errors.model}</p>}
        </div>

        <div className="settings-field">
          <label className="settings-label" htmlFor="setting-base-url">
            Base URL
          </label>
          <input
            id="setting-base-url"
            className="settings-input"
            type="text"
            value={baseURL}
            placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
            onChange={(e) => setBaseURL(e.target.value)}
          />
          {errors.baseURL && <p className="settings-error">{errors.baseURL}</p>}
        </div>
      </div>

      {/* 2.3 操作区：保存设置 */}
      <div className="settings-actions">
        <button type="button" className="save-button" onClick={handleSave}>
          保存设置
        </button>
      </div>
    </div>
  )
}

export default SettingsPanel
