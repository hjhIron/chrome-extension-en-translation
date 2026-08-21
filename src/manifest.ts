import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: '网页翻译',
  version: '0.1.0',
  description: '提取英文网页文章并调用 AI 大模型翻译为中文',
  action: {
    default_title: '网页翻译',
    default_popup: 'src/popup/index.html',
  },
  permissions: ['activeTab', 'scripting', 'storage'],
})
