# 中国大陆赛前环境准备

请在比赛开始前完成以下动作。公开环境准备不算提前答题，但不要在 14:00 前实现
LinkHub 的核心功能。

## 必装软件

- Git 2.30 或更高；
- Docker Desktop 4.x，并确保 `docker compose version` 可用；
- 至少 4 GB 可用内存和 3 GB 可用磁盘；
- 一个可用的 AI 编程工具，以及自己的备用网络方案。

本题默认由 Docker 提供 Node.js，宿主机无需安装 Node、npm 或 SQLite。

## 赛前检查

```bash
cp .env.example .env
docker pull node:22-alpine
./scripts/doctor.sh
docker compose build
```

若拉取 Docker Hub 较慢，可在 Docker Desktop 的 Engine 配置中使用自己信任的镜像
加速服务；主办方不提供或背书公共镜像站。修改后应重启 Docker Desktop，再运行
`docker pull node:22-alpine` 验证。

## 开赛后

```bash
docker compose up --build
```

另开终端：

```bash
./scripts/test.sh
```

默认地址为前端 <http://localhost:5173>、API <http://localhost:3000>。
如果端口冲突，先在 `.env` 中修改宿主机端口；容器内部端口不能更改。

## 常见故障

| 现象 | 处理 |
|---|---|
| `Cannot connect to the Docker daemon` | 启动 Docker Desktop，等待状态变为 Running |
| `port is already allocated` | 修改 `.env` 中的 `API_PORT` 或 `WEB_PORT` |
| 拉取依赖超时 | 切换网络或可信镜像加速，保留报错截图 |
| Apple Silicon 镜像报架构错误 | 删除手工写入的 `platform`，使用官方多架构镜像 |
| AI 服务不可用 | 换自己的备用工具；比赛不会因此单独补时 |
