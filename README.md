# 启迪心灵 - 每日金句

一个优雅的每日金句 Web 应用，提供精选金句阅读、收藏、分享功能，支持 AI 自动生成金句内容。

## 技术栈

- **前端**: Vue 3 (Composition API + `<script setup>`)
- **后端**: Cloudflare Pages Functions (JavaScript)
- **数据库**: Cloudflare D1 (SQLite 兼容)
- **AI**: OpenAI 兼容 API（可切换模型）
- **构建**: Vite 5
- **部署**: Cloudflare Pages

## 项目结构

```
jinju-app/
├── functions/              # Pages Functions 后端
│   ├── _middleware.js      # CORS、安全头、请求日志
│   ├── [[path]].js         # 404 兜底
│   └── api/                # API 路由
│       ├── _utils.js       # 共享工具函数
│       ├── phrases/        # 金句相关
│       │   ├── daily.js    # GET 获取每日金句
│       │   └── refresh.js  # POST 刷新金句
│       ├── favorites/      # 收藏管理
│       │   ├── index.js    # GET 列表 / POST 添加
│       │   └── [id].js     # DELETE 删除
│       ├── feedback.js     # POST 意见反馈
│       ├── rating.js       # POST 应用评分
│       ├── status.js       # GET 服务器状态
│       └── cron/daily.js   # 每日定时任务
├── src/                    # Vue 3 前端源码
│   ├── main.js             # 入口文件
│   ├── App.vue             # 根组件
│   ├── style.css           # 全局样式
│   ├── api/                # API 客户端
│   ├── stores/             # 状态管理
│   ├── utils/              # 工具函数
│   └── components/         # 页面组件
│       ├── SplashScreen.vue
│       ├── HomePage.vue
│       ├── DetailPage.vue
│       ├── FavoritesPage.vue
│       ├── SettingsPage.vue
│       ├── BottomNav.vue
│       ├── LoadingOverlay.vue
│       ├── ErrorOverlay.vue
│       └── Notification.vue
├── public/                 # 静态资源
├── schema.sql              # D1 数据库建表脚本
├── data.sql                # D1 初始数据
├── package.json
├── vite.config.js
└── wrangler.toml
```

## 快速开始

### 前置条件

- Node.js >= 18
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)（`npm install -g wrangler`）
- Cloudflare 账号（用于 D1 数据库）
- OpenAI 兼容 API Key

### 本地开发

```bash
# 1. 安装依赖
npm install

# 2. 设置环境变量（复制并填写）
cp .env.example .env
# 编辑 .env，填入 OPENAI_API_KEY

# 3. 启动开发环境
npm run pages:dev
# 这会同时启动 Vite 前端 (5173) 和 Pages Functions (8788)
# 访问 http://localhost:5173
```

> **注意**: 本地开发时 `wrangler pages dev` 不会自动创建 D1 数据库。如果要测试数据库功能，需要先创建 D1 并绑定。如果仅测试前端 UI，API 不可用时会自动使用备用数据。

### 构建

```bash
npm run build
# 输出到 dist/ 目录
```

## 部署

### 1. 创建 D1 数据库

```bash
npx wrangler d1 create jinju-db
```

将返回的 `database_id` 填入 `wrangler.toml`：

```toml
[[d1_databases]]
binding = "DB"
database_name = "jinju-db"
database_id = "<你的 database_id>"
```

### 2. 导入表结构和数据

```bash
npx wrangler d1 execute jinju-db --file=schema.sql
npx wrangler d1 execute jinju-db --file=data.sql
```

### 3. 设置环境变量

在 Cloudflare 面板 → Pages → jinju-app → 设置 → 环境变量，添加：

| 变量名 | 说明 |
|---|---|
| `OPENAI_API_KEY` | OpenAI 兼容 API Key |
| `OPENAI_BASE_URL` | 可选，自定义 API 端点 |
| `AI_MODEL` | 可选，模型名称（默认 gpt-4o-mini） |

### 4. 部署到 Cloudflare Pages

```bash
npm run deploy
# 或分步执行：
npm run build
npx wrangler pages deploy dist --project-name jinju-app
```

## API 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/phrases/daily` | 获取每日金句 |
| POST | `/api/phrases/refresh` | 刷新金句（每日限 3 次） |
| GET | `/api/favorites` | 获取收藏列表 |
| POST | `/api/favorites` | 添加收藏 |
| DELETE | `/api/favorites/:id` | 删除收藏 |
| POST | `/api/feedback` | 提交意见反馈 |
| POST | `/api/rating` | 提交应用评分 |
| GET | `/api/status` | 服务器状态 |

所有接口返回格式统一：

```json
// 成功
{ "success": true, "data": { ... } }

// 失败
{ "success": false, "error": "错误描述" }
```

## 数据流

```
用户访问 → Vue 前端 → /api/* → Pages Functions → D1 Database
                                               ↕
                                            AI API (OpenAI)
```

1. 首次加载 `GET /api/phrases/daily` 从 D1 缓存获取金句
2. 缓存不足时调用 AI API 生成新金句并存入缓存
3. AI 不可用时使用内置备用数据（10 条经典金句）
4. 定时任务每日清理过期缓存和审计日志

## 功能特性

- **卡片滑动**：上滑/下滑切换金句，阻尼动画
- **双击收藏**：双击卡片收藏金句，心形动画反馈
- **专注模式**：点击卡片进入全屏专注阅读
- **收藏管理**：收藏列表、编辑删除、批量操作
- **离线支持**：Service Worker + localStorage 缓存
- **PWA**：可添加到主屏幕，类原生体验
- **每日刷新**：每日可刷新 3 次，获取 AI 生成的新金句
- **设置定制**：字体大小/风格、浅色/深色/自动主题
- **数据导入导出**：收藏数据 JSON 导入导出

## 开发命令

```bash
npm run dev            # 启动 Vite 开发服务器
npm run build          # 构建生产版本
npm run preview        # 预览构建产物
npm run pages:dev      # 启动完整的 Pages 本地环境
npm run deploy         # 构建并部署到 Cloudflare
```
