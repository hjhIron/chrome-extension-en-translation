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
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['src/content/index.ts'],
    },
  ],
  permissions: ['activeTab', 'scripting', 'storage'],
  // 允许 Background 跨域调用用户配置的模型服务（OpenAI 兼容端点）
  host_permissions: ['https://*/*'],
})
