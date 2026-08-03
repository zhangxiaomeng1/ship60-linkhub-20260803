# LinkHub 行为契约

评测只依赖下列黑盒行为。你可以修改任意源码、替换框架或语言，但必须保留
`docker compose up --build` 启动方式和端口契约。

## 服务端口

| 服务 | 容器端口 | 默认宿主机端口 |
| --- | ---: | ---: |
| API | 3000 | 3000 |
| Web | 5173 | 5173 |

评测时可能通过 `API_PORT`、`WEB_PORT`、`VITE_API_URL` 覆盖宿主机端口。

## API

### `GET /health`

- `200`
- JSON：`{"ok": true}`

### `POST /links`

请求：

```json
{"url":"https://example.com/path?a=1"}
```

成功：

- `201`
- 返回至少包含 `code`、`url`、`status`、`clicks`
- `status` 初始为 `active`
- `clicks` 初始为 `0`
- `code` 必须唯一，并匹配 `[A-Za-z0-9_-]{6,12}`

失败：

- 缺少、非字符串、超过 2048 字符或不是 `http/https` URL：`422`
- JSON 错误体至少包含非空字符串字段 `error`

重复提交同一 URL 可以生成不同短码，不要求去重。

### `GET /links`

- `200`
- 返回 JSON 数组
- 每项至少包含 `code`、`url`、`status`、`clicks`

### `GET /links/:code`

- active 链接：`302`，`Location` 等于原 URL，并把点击数原子增加 1
- 不存在或 disabled：`404`

### `PATCH /links/:code/status`

请求：

```json
{"status":"disabled"}
```

- 只接受 `active` 或 `disabled`
- 成功：`200`，返回更新后的链接
- 非法 status：`422`
- code 不存在：`404`

## 持久化

数据必须写入 SQLite。仅使用内存或浏览器 `localStorage` 不合格。评测会在保留
Docker volume 的情况下重启 API 服务，再查询创建过的链接。

## Web Dashboard

页面必须能完成“输入 URL → 创建 → 展示 → 禁用/启用”的闭环，并保留下列稳定选择器：

| 元素 | 选择器 |
| --- | --- |
| URL 输入框 | `[data-testid="url-input"]` |
| 创建按钮 | `[data-testid="create-button"]` |
| 错误提示 | `[data-testid="error-message"]` |
| 链接表格或列表 | `[data-testid="links-list"]` |
| 单条记录 | `[data-testid="link-row"]` |
| 状态切换按钮 | `[data-testid="status-toggle"]` |

UI 可以自由设计，但必须在 Chromium 1280×800 下可操作。

## 评测提示

公开测试只覆盖基本契约。隐藏评测还会覆盖边界值、并发唯一性、数据隔离、服务重启和
真实浏览器操作。不要硬编码公开测试数据。

