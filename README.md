# Ship60 #001：LinkHub 短链接分析平台

你有 60 分钟，把 Starter Repo 补成一个可用的短链接分析产品。

## 最快开始

```bash
cp .env.example .env
./scripts/doctor.sh
docker compose up --build
```

另开终端运行公开测试：

```bash
./scripts/test.sh
```

访问：

- 前端：<http://localhost:5173>
- API：<http://localhost:3000>

初始 Starter 可以启动，但核心接口会返回 `501`，公开测试不会全绿。这是题目的一部分。

## 交付目标

请优先完成：

1. 创建短链接；
2. 列出短链接；
3. 访问短链接并 `302` 跳转；
4. 准确记录点击次数；
5. 禁用和重新启用链接；
6. SQLite 持久化；
7. 可操作的 Dashboard。

完整行为契约见 [CHALLENGE.md](./CHALLENGE.md)，比赛规则见
[RULES.md](./RULES.md)。中国大陆环境准备见
[docs/CHINA_SETUP.md](./docs/CHINA_SETUP.md)。

## 提交

比赛结束前执行：

```bash
./scripts/submit.sh
```

把脚本输出的 Git commit SHA 发给主办方。只有已提交的 commit 会被评测。
