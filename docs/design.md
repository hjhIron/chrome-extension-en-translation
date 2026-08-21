# Chrome 浏览器英文网页 AI 翻译插件 — 技术架构设计文档

> 关联需求文档：[proposal.md](./proposal.md)
> 本文档仅描述技术架构与设计决策，不包含代码实现内容。

## 1. 设计目标与约束

| 类别 | 约束 |
| --- | --- |
| 浏览器 | Chrome，使用 Manifest V3 |
| 界面技术 | React（Side Panel 侧边栏页面，占满页面高度），Markdown 渲染使用 `md-wx` 组件 |
| 内容提取 | 需在浏览器内容脚本（Content Script）环境中运行，纯前端完成 |
| 翻译模型 | 通过 OpenAI SDK 兼容接口调用，本项目默认使用 **Qwen** 系列模型（DashScope 兼容模式） |
| 网络请求 | 由后台 Service Worker 发起（MV3 下 Content Script 跨域受限） |
| 存储 | 仅本地持久化最近一次翻译结果，无历史记录 |

## 2. 技术选型总览

| 模块 | 技术方案 | 说明 |
| --- | --- | --- |
| 正文提取 | Mozilla Readability（`@mozilla/readability`） | 提取正文 HTML 及元数据（标题、作者） |
| HTML→Markdown | Turndown（`turndown`） | 将提取出的正文 HTML 转换为标准 Markdown |
| 界面框架 | React 18 + TypeScript | Popup 界面 |
| Markdown 渲染 | `md-wx`（npm 包，React 组件库） | 使用其 `MarkdownRenderer` 组件渲染译文，内置 5 种主题、复制与主题切换能力 |
| 构建工具 | Vite + CRXJS | 面向 Manifest V3 插件的 React 构建与打包 |
| 翻译 API | OpenAI SDK 兼容接口 + Qwen 模型 | 通过 DashScope 兼容模式（`/compatible-mode/v1`）调用，支持流式输出 |
| 本地存储 | `chrome.storage.local` | 持久化最近一次翻译结果 |
| 权限 | `activeTab`、`scripting`、`storage`、`sidePanel` | 按需最小化权限（含侧边栏所需权限） |

## 3. 内容提取技术方案（核心难点）

### 3.1 方案调研与对比

| 方案 | 语言/环境 | 提取质量 | 是否适合本插件 | 结论 |
| --- | --- | --- | --- | --- |
| Mozilla Readability | JavaScript，可在浏览器 DOM 环境运行 | 良（F1 约 0.91–0.92） | 适合，Firefox 阅读模式同款引擎，在 Content Script 中开箱即用，返回结构化 HTML 与元数据 | **采用** |
| Trafilatura | 主要为 Python（新出 Rust/NAPI 版） | 优（F1 约 0.95+） | 不适合，Python 无法在插件前端运行；NAPI 原生绑定版本过新（v0.1.0），在 Chrome 插件沙箱中加载原生模块风险高 | 排除 |
| Mercury Parser | JavaScript | 良，但项目已长期停止维护（数年前） | 不推荐，维护停滞，规则库陈旧 | 排除 |
| 纯正则/手写选择器 | JavaScript | 差 | 不通用，逐站适配成本高 | 排除 |

### 3.2 选定方案

采用 **Readability 提取正文 + Turndown 转换 Markdown** 的组合：

1. **Readability**：基于文本密度、链接密度、语义化标签（`article`、`main`、`aside`、`nav` 等）等启发式规则，自动定位正文子树，并顺带解析出标题与作者（byline）等元数据。被 Firefox 阅读模式、Safari Reader、大量浏览器插件生产验证，适合"典型文章形态页面"。
2. **Turndown**：将 Readability 输出的正文 HTML 片段转换为 GitHub 风格 Markdown，保留标题层级、段落、列表、引用、代码块、加粗、图片等结构。

### 3.3 提取与转换流程设计

处理流程（均在 Content Script 中完成）：

1. **DOM 克隆**：克隆当前文档副本，避免 Readability 修改页面原 DOM。
2. **正文提取**：在克隆文档上运行 Readability，得到正文 HTML 与元数据（标题、作者）。
3. **识别失败处理**：若未提取到有效正文（如非文章类页面），直接返回错误，终止后续流程。
4. **Markdown 转换**：使用 Turndown 将正文 HTML 转为 Markdown。
5. **图片处理**：
   - 将 `<img>` 转换为 `![alt](src)`；
   - `alt` 取图片替代文本，缺失则为空；
   - `src` 统一解析为**绝对地址**（相对路径基于当前页面 URL 补全）；
   - 处理懒加载图片：读取 `data-src`、`data-original`、`srcset` 等属性兜底取图地址。
6. **元数据组装**：输出结构化对象 `{ title, author, url, markdown }`，供后续翻译与排版使用。

### 3.4 已知边界

- 对依赖懒加载/滚动加载的极少数动态页面，仅能提取当前已渲染内容（明确能力边界）。
- 登录墙、CSP 严格页面等场景可能受限，属浏览器安全限制，无法绕过。

## 4. 翻译模块设计

### 4.1 接入方式

采用 **OpenAI SDK 兼容** 的接口设计：

- 项目默认使用 **Qwen 模型**（通过阿里云百炼 DashScope 的 OpenAI 兼容模式端点 `https://dashscope.aliyuncs.com/compatible-mode/v1` 访问）。
- 将 `baseURL`、模型名、API Key 配置化，未来可无缝切换至其他提供 OpenAI 兼容接口的模型厂商（如 DeepSeek 等）。

### 4.2 请求设计

- **消息体结构**：系统提示词（约束"保留 Markdown 结构、输出格式"）+ 用户内容（提取得到的 Markdown 原文）。
- **格式约束**：提示词要求模型保留原文 Markdown 结构（标题、段落、列表、引用、图片等），并遵循需求文档规定的输出模板。
- **流式输出**：开启流式（stream）响应，将增量内容逐步透传给侧边栏，支撑打字机效果。

### 4.3 执行位置

翻译 API 调用统一放在 **Background Service Worker** 中执行：

- 规避 Content Script 的跨域（CORS）限制；
- 侧边栏与 Background 通过 `chrome.runtime` 消息通道传递增量译文，Background 收到流式分片后转发给侧边栏。
- 侧边栏在浏览其他页面时保持打开（优于 Popup 弹窗的点击即关），翻译过程不因页面切换而中断。

### 4.4 上下文长度控制

- 对超长文章设置长度阈值，超出时采用"保留开头 + 结尾、中间摘要省略"的策略，避免超出模型上下文窗口；若截断后仍不可翻译则返回错误。

### 4.5 配置管理

- API Key、模型名、Base URL 等配置由用户在侧边栏设置面板中填写，存于 `chrome.storage.local`。
- 不做任何密钥硬编码。

## 5. 前端展示设计（Side Panel 侧边栏）

### 5.1 界面结构

- 顶部：操作区（提取翻译按钮、错误提示区、加载状态）。
- 主体：翻译结果展示区，使用 `md-wx` 的 `MarkdownRenderer` 组件渲染最终 Markdown。
- 设置区：模型配置（API Key、模型名、Base URL）。
- 整体为自适应宽度纵向布局，高度撑满浏览器页面；由 Popup 弹窗演进为 Chrome 右侧边栏，为长译文提供充足空间。

### 5.2 打字机效果

- 渲染时对翻译结果流式增量接收：Background 推送一个分片，界面立即追加展示，形成类似 ChatGPT 的动态输出效果。
- 全部流结束后，将完整结果一次性写入本地存储。

### 5.3 结果展示（md-wx 集成设计）

翻译完成后，最终内容遵循需求文档规定的输出格式（文章标题、作者、原文链接、翻译正文），使用 `md-wx` 组件渲染展示。md-wx 的集成完全依据 [md-wx-api-usage.md](./md-wx-api-usage.md)，要点如下：

- **安装**：通过 npm 安装 `md-wx` 包。
- **核心组件**：使用 `MarkdownRenderer` 组件渲染 Markdown；使用前引入 `md-wx/dist/style.css`。
- **Props**（取自参考文档中的类型定义与默认值）：
  - `markdown`：Markdown 内容（默认 `''`）。
  - `theme`：主题名称，可选 `minimal`（默认）、`sakura`、`forest`、`ocean`、`sunset`。
  - `showSettings`：是否显示设置面板（默认 `true`）。
  - `followSystemTheme`：是否跟随系统主题（默认 `true`）。
  - `defaultViewMode`：默认视图模式（默认 `mobile`）。
  - `enableCopy`：是否启用复制功能（默认 `true`）。
  - `enableThemeSwitch`：是否启用主题切换（默认 `true`）。
  - `enableViewModeToggle`：是否启用视图模式切换（默认 `true`）。
  - `onThemeChange`：主题切换回调。
  - `onViewModeChange`：视图模式切换回调。
  - `onCopy`：复制结果回调（成功/失败）。
- **Hooks**：参考文档提供 `useTheme`、`useViewModeContext`、`useCopyToClipboard`，可按需使用。
- **主题清单**：`minimal`（极简白，默认）、`sakura`（樱花粉）、`forest`（森林绿）、`ocean`（海洋蓝）、`sunset`（日落橙）。

## 6. 本地持久化设计

- 使用 `chrome.storage.local` 存储**唯一一条**记录：`{ title, author, url, markdown, updatedAt }`，键名固定，后一次翻译覆盖前一次。
- 侧边栏打开时读取该记录并展示（若存在），实现"最近一次翻译结果可复用"。
- 不设计历史记录、不提供多条数据管理。

## 7. 整体数据流

```mermaid
flowchart LR
    A[用户点击插件图标] --> B[Popup 打开]
    B --> C[请求 Content Script 提取正文]
    C --> D[Readability 提取正文 HTML + 元数据]
    D --> E[Turndown 转为 Markdown]
    E --> F{提取成功?}
    F -- 否 --> G[返回错误提示]
    F -- 是 --> H[发送正文给 Background]
    H --> I[Background 调用 Qwen API<br/>OpenAI 兼容接口 + 流式]
    I -- 流式分片 --> J[Popup 打字机效果渲染]
    J --> K[完成后写入 chrome.storage.local]
    K --> L[使用 md-wx 展示完整译文]
```

## 8. 目录结构规范

```
chrome-extension-en-translation/
├── docs/                          # 文档（需求、设计等）
├── public/
│   └── icons/                     # 插件图标（16/48/128）
├── src/
│   ├── background/                # Service Worker（后台）
│   │   └── index.ts               # 消息处理、翻译 API 调用
│   ├── content/                   # 内容脚本
│   │   ├── index.ts               # 内容脚本入口、消息监听
│   │   └── extractor.ts           # 正文提取 + Markdown 转换（核心）
│   ├── sidepanel/                 # 界面（React，Side Panel 侧边栏页面）
│   │   ├── App.tsx                # 应用入口组件
│   │   ├── components/            # UI 组件（按钮、错误提示等）
│   │   │   ├── TranslateButton.tsx
│   │   │   ├── ResultView.tsx     # 结果展示（md-wx 渲染）
│   │   │   └── SettingsPanel.tsx  # 模型配置面板
│   │   ├── hooks/                 # 自定义 Hook（流式接收、状态管理）
│   │   ├── styles/                # 样式文件
│   │   └── index.tsx              # React 挂载入口
│   ├── shared/                    # 共享代码
│   │   ├── constants.ts           # 常量（存储键名、默认配置）
│   │   ├── messages.ts            # 消息类型与协议定义
│   │   └── types.ts               # 公共类型定义
│   └── manifest.ts                # Manifest 配置（MV3）
├── .eslintrc / eslint.config      # 代码规范配置
├── .prettierrc                    # 格式化配置
├── package.json
├── tsconfig.json
├── vite.config.ts                 # 构建配置（CRXJS）
└── README.md
```

**目录职责约定：**

| 目录 | 职责 | 禁止事项 |
| --- | --- | --- |
| `src/background` | 网络请求、模型调用、消息路由 | 不包含 DOM 操作 |
| `src/content` | 页面 DOM 提取与转换 | 不发起外部网络请求 |
| `src/sidepanel` | 界面渲染、用户交互、结果展示 | 不直接调用翻译 API |
| `src/shared` | 跨模块共享的类型、常量、协议定义 | 不包含业务逻辑 |
| `docs` | 需求与设计文档 | 不存放源码 |

## 9. 编程规范

### 9.1 语言与类型

- 统一使用 **TypeScript**（严格模式），禁止 `any` 滥用；公共数据结构必须在 `src/shared/types.ts` 统一定义。
- 全项目代码注释使用中文。

### 9.2 命名规范

| 对象 | 规范 | 示例 |
| --- | --- | --- |
| 目录/文件 | kebab-case | `result-view.tsx` |
| 组件 | PascalCase | `ResultView` |
| 函数/变量 | camelCase | `extractArticle` |
| 常量（不可变） | UPPER_SNAKE_CASE | `STORAGE_KEY_RESULT` |
| 类型/接口 | PascalCase | `TranslationResult` |
| 消息类型 | 字符串常量，语义化前缀 | `TRANSLATE_START` / `TRANSLATE_CHUNK` |

### 9.3 代码质量

- ESLint（推荐 TypeScript + React 插件）与 Prettier 统一格式化，提交前须通过。
- 单文件职责单一：工具函数与组件逻辑分离。
- 关键路径（提取、翻译、存储）不写重复逻辑，复用 `src/shared` 中定义的类型与常量。
- 错误处理：所有异步流程必须有失败分支，向用户返回明确错误提示。

### 9.4 消息通信约定

- Popup ↔ Content Script ↔ Background 之间的通信统一使用 `src/shared/messages.ts` 中定义的消息类型，禁止散落字符串。
- 异步消息处理必须保持消息通道开启（MV3 中 Background 异步响应须显式保持通道），避免回调收不到结果。

### 9.5 Git 提交规范

- 提交信息使用 `feat / fix / refactor / docs / chore` 等 Conventional Commits 前缀，简明描述改动目的。

## 10. 安全与隐私

- API Key 仅存于 `chrome.storage.local`，不写入代码、不随包分发。
- 仅请求必要的权限：`activeTab`、`scripting`、`storage`、`sidePanel`。
- 页面内容仅发送给用户配置的模型服务用于翻译，不向第三方传输。
- 所有网络请求仅由 Background 发起，Content Script 不做任何外呼。

## 11. 风险与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 部分站点提取效果差 | 翻译质量下降 | Readability 提取失败时返回错误；保留元数据兜底（标题取 `document.title`） |
| 超长文章超出模型上下文 | 请求失败 | 长度阈值 + 首尾截断策略，超限返回错误 |
| API 依赖网络稳定性 | 流式中断 | 网络错误时终止流程并提示用户重试 |
| 新站点结构变化 | 提取退化 | Readability 启发式自适应，无需逐站维护规则 |
