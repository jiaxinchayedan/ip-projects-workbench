# IP 内容项目工作台 — 列表页

个人 IP 内容项目管理列表页，路由 `/workbench/ip/projects`。

## 技术栈

- React 18 + TypeScript + TDesign 5
- Vite 6 构建
- MSW 2 mock API
- Vitest 单元测试 + Playwright e2e 测试

## 快速开始

```bash
# 安装依赖
npm ci

# 开发模式（自动启动 MSW mock）
npm run dev
# 访问 http://127.0.0.1:5173/workbench/ip/projects

# 构建
npm run build

# 单元测试
npm run test

# e2e 测试（需先安装 Playwright 浏览器）
npx playwright install chromium
npm run test:e2e
```

## 功能

### 表格列

| 列 | 说明 |
|---|---|
| 项目标题 | IP 内容项目名称 |
| 栏目类型 | 对谈 / 现场版 / 讲座 |
| 嘉宾 | 参与嘉宾列表 |
| 录制日期 | 项目录制时间 |
| 状态 | 草稿/处理中/转码中/审核中/处理失败/已发布（彩色标签） |
| 处理进度 | 当前步骤 + 百分比 + 进度条；失败项目显示失败步骤 |
| 授权状态 | 未授权(灰)/部分授权(橙)/完全授权(绿) |
| 敏感标记 | 待处置敏感标记数，>0 红色 |
| 审核状态 | 待审核/已通过/已驳回/免审 |
| 负责人 | 项目负责人 |
| 更新时间 | 最近更新时间 |
| 操作 | 失败项目显示「重跑」按钮 |

### 筛选与搜索

- 按项目状态、栏目类型、授权状态、负责人筛选
- 按标题或嘉宾关键词搜索
- 筛选条件写入 URL 查询参数，刷新后保持
- 每页 20 条，分页参数也写入 URL

### 轮询

- 处理中（processing/transcoding）项目每 10 秒轮询一次进度
- 页面隐藏时停止轮询（`visibilitychange` 事件监听），恢复可见时自动恢复
- 单次最多轮询 30 分钟（180 次），超时后提示手动刷新
- 离开页面（组件卸载）后立即停止轮询

### 重跑

- 处理失败的项目显示失败步骤和「重跑」按钮
- 点击后调用 `POST /api/ip/projects/:id/retry`
- 重跑成功后项目状态更新为「处理中」，开始轮询进度

## Mock API

使用 MSW (Mock Service Worker) 拦截 API 请求，仅开发环境启用。

| 接口 | 方法 | 说明 |
|---|---|---|
| `/api/ip/projects` | GET | 列表查询（筛选/搜索/分页）；带 `ids` 参数时走批量轮询 |
| `/api/ip/projects/:id` | GET | 单个项目详情 |
| `/api/ip/projects/:id/retry` | POST | 重跑失败项目（返回 202） |

### Mock 数据

12 条虚构项目数据，覆盖 6 种状态各 2 条：

| 状态 | 数量 | 说明 |
|---|---|---|
| draft | 2 | 草稿，进度 0% |
| processing | 2 | 处理中，轮询演示用 |
| transcoding | 2 | 转码中 |
| reviewing | 2 | 审核中 |
| failed | 2 | 处理失败，重跑演示用 |
| published | 2 | 已发布，进度 100% |

全部为虚构数据，不含任何真实个人信息或企业信息。

## 测试

### 单元测试（Vitest）

| 文件 | 用例数 | 覆盖验收标准 |
|---|---|---|
| `tests/status_render.test.tsx` | 6 | 标准 1：6 种状态标签与进度显示 |
| `tests/filter_url.test.tsx` | 2 | 标准 2：筛选条件写入 URL 并持久化 |
| `tests/polling.test.tsx` | 3 | 标准 3：卸载停止轮询 + 可见性切换 + 30min 上限 |
| `tests/retry.test.tsx` | 1 | 衍生：重跑按钮调用接口 |
| **合计** | **12** | |

```bash
npm run test  # npx vitest run --reporter=json
```

### E2E 测试（Playwright）

| 文件 | 用例数 | 覆盖验收标准 |
|---|---|---|
| `e2e/responsive.spec.ts` | 2 | 标准 4：1440/1920 宽度无溢出 |

```bash
npm run test:e2e  # npx playwright test
```

## 截图

| 文件 | 说明 |
|---|---|
| `docs/screenshots/six-statuses.png` | 6 种项目状态截图 |
| `docs/screenshots/filter-persist.png` | 筛选条件 URL 持久化截图 |
| `docs/screenshots/table-1440.png` | 1440 宽度表格截图 |
| `docs/screenshots/table-1920.png` | 1920 宽度表格截图 |

## 对接说明

本单接口全用 MSW mock。真实环境对接点：

- **列表查询**：`GET /api/ip/projects`（筛选/搜索/分页参数）
- **进度轮询**：`GET /api/ip/projects?ids=...`（批量查询处理中项目进度）
- **重跑**：`POST /api/ip/projects/:id/retry`
- **IAM**：需接入工作台登录态（本单未实现）
- **小程序端**：不在本单范围
