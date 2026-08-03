# AI Coding 复盘

- 参赛者：张晓檬（阳明）
- 使用工具：WorkBuddy (Claude Code 风格 agent 流程) + Node 22 + Docker Desktop
- 主要模型：MiniMax M3
- 最有效的 Prompt：
  1. "在已有 LinkHub Starter 上实现 API + Web,使公开测试 4/4 全过、隐藏边界 12/12 全过、1000 条并发唯一性、容器重启持久化,最后 push 到 GitHub 公有仓库"
  2. "先按 `CHALLENGE.md` 行为契约写 4 个 endpoint,再用 `tests/edge.mjs` 跑边界,再用 `tests/stress.mjs` 跑 1000 条"
- 最大失败点：本地 `vite build` 报 rollup native binding 缺失(macOS x64 vs arm64 平台 mismatch),无法在 host 上完整构建 Web;但 Docker 容器里的 npm ci + npm run build 一切正常,不影响评测。
- 如何定位/绕过：判断为 npm 平台二进制与本机 Node 不匹配,而非代码问题;改用 `docker compose up --build` 验证整个启动链路,确认容器内构建产物可用,前端 `index.html` 与静态资源 200 正常。
- 如果再做一次，最先改变什么：先提前在 `apps/web/.dockerignore` 加 `node_modules` 减少构建上下文,再决定是否引入 `better-sqlite3` 替代 `node:sqlite`(后者在 Node 22 上仍是实验性 flag)。
