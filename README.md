# 网页翻译（Chrome 扩展）

一款 Chrome 浏览器翻译插件：提取当前英文网页的主要文章内容，转换为 Markdown 格式，调用 AI 大模型（OpenAI 兼容接口）翻译为中文，并以打字机效果流式展示译文。

## 功能特性

- **正文提取**：基于 Mozilla Readability 自动识别页面主要文章内容，排除导航、广告等干扰信息。
- **Markdown 转换**：Turndown 将正文转为标准 Markdown，保留标题、列表、引用、代码块等结构；图片自动转为 `![alt](src)` 并补全绝对地址。
- **AI 翻译**：调用 OpenAI 兼容接口（默认 Qwen / 阿里云 DashScope），支持流式输出。
- **打字机效果**：译文随流式分片逐段动态展示，状态区实时显示已输出字数。
- **富文本渲染**：翻译完成后使用 `md-wx` 组件渲染，内置 5 种主题切换与一键复制。
- **本地持久化**：仅保存最近一次翻译结果，关闭并重开插件仍可查看。
- **下载导出**：一键将译文下载为 `.md` 文件，文件名基于文章标题生成。

## 技术栈

- Chrome 扩展 Manifest V3
- React 18 + TypeScript（严格模式）
- Vite + CRXJS
- Mozilla Readability + Turndown（内容提取）
- `md-wx`（Markdown 渲染）
- OpenAI 兼容 API（`fetch` 直连，支持 Qwen / DeepSeek 等任意兼容服务）

## 安装与构建

```bash
# 安装依赖
npm install

# 开发模式（热更新）
npm run dev

# 生产构建
npm run build
```

### 加载到 Chrome

1. 执行 `npm run build`，产物输出到 `dist/` 目录。
2. 打开 Chrome，进入 `chrome://extensions/`。
3. 开启右上角「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择 `dist/` 目录。

## 配置

点击插件弹窗标题栏的「⚙ 设置」进入设置面板，填写三项配置：

| 配置项 | 说明 | 默认值 |
| --- | --- | --- |
| API Key | 模型服务的访问密钥（必填） | 空 |
| 模型名 | 使用的模型名称（必填） | `qwen-plus` |
| Base URL | OpenAI 兼容模式端点（必填） | `https://dashscope.aliyuncs.com/compatible-mode/v1` |

- 保存前做非空校验，通过后写入本地存储，即刻生效。
- 如需使用其他模型厂商（如 DeepSeek），将 Base URL 与模型名改为对应服务的 OpenAI 兼容端点即可。

## 使用说明

1. 在英文文章页面点击浏览器工具栏的插件图标。
2. 点击「一键翻译」：插件自动提取正文 → 调用模型翻译 → 打字机效果展示译文。
3. 翻译完成后可执行：
   - **⬇ 下载 .md**：将译文导出为 `.md` 文件。
   - **📋 复制**：复制译文 Markdown 到剪贴板。
   - **🎨 主题**：切换 md-wx 的 5 种内置主题。
4. 关闭并重新打开插件，可查看最近一次翻译结果。

### 常见错误提示

| 场景 | 提示 |
| --- | --- |
| 非文章页面（无法提取正文） | ❌ 无法识别文章内容… |
| 未配置 API Key | ❌ 未配置 API Key，请先在设置面板中填写 |
| 网络中断 / 无法连接模型服务 | ❌ 无法连接模型服务，请检查网络或 Base URL 配置 |
| 模型服务返回错误（如密钥无效） | ❌ 模型服务返回错误（HTTP xxx）… |
| 文章过长且截断后仍超限 | ❌ 文章过长，截断后仍超出模型可处理长度，无法翻译 |
| 浏览器内部页面（如设置页） | ❌ 当前页面不支持注入内容脚本 |

## 目录结构

```
├── docs/                      # 需求、设计、任务拆分、页面布局文档
├── src/
│   ├── background/            # Service Worker：消息路由、翻译流式调用、结果持久化
│   ├── content/               # 内容脚本：正文提取 + Markdown 转换
│   ├── popup/                 # Popup 界面（React）：翻译流程、结果展示、设置面板
│   ├── shared/                # 共享类型、常量、消息协议、格式化工具
│   └── manifest.ts            # Manifest 配置（MV3）
├── trae/                      # AI 项目规则
├── dist/                      # 构建产物
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 开发脚本

```bash
npm run dev       # 开发模式
npm run build     # 生产构建
npm run preview   # 预览构建产物
npx tsc --noEmit  # 类型检查
```

## 隐私说明

- API Key 仅保存在本地 `chrome.storage.local`，不写入代码、不随包分发。
- 页面内容仅发送给用户配置的模型服务用于翻译，不向第三方传输。
- 网络请求均由后台 Service Worker 发起，内容脚本不做任何外呼。
