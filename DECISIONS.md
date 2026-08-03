# 决策记录

| 时间 | 决策 | 原因 | 放弃了什么 |
| --- | --- | --- | --- |
| 14:00 | 用 Starter 自带的 Fastify + node:sqlite,不在 API 层引入 better-sqlite3 | 减少依赖,node:sqlite 同步 API 够用,评测只测黑盒行为 | better-sqlite3 的预编译二进制和更丰富 API |
| 14:05 | 短码长度 7,字母表 `[A-Za-z0-9_-]`(64 字符) | 满足 `[A-Za-z0-9_-]{6,12}`;7 字符空间 ≈ 4×10¹²,1000 条并发碰撞概率 ≈ 10⁻⁷ | 更长(更安全)或更短(更易记) |
| 14:08 | POST 写入失败用 try/catch + 重试 20 次 | UNIQUE 冲突是合法的并发处理方式,比 SELECT-then-INSERT 更安全 | 分布式/全局锁 |
| 14:10 | GET /links/:code 一次 SQL 原子 `UPDATE clicks = clicks + 1 ... WHERE code=? AND status='active'` | 避免先读后写竞态;在 DatabaseSync 同步 API 下天然串行,Node 22 上 WAL 模式支持并发读 | 写时锁或事务包裹两步 |
| 14:15 | 422 错误体仅放 `{ error: string }`,不带 details/trace | 题目说"JSON 错误体至少包含非空字符串字段 error",简洁够用 | 详细错误对象(便于前端调试) |
| 14:20 | 跳码校验 `/^[A-Za-z0-9_-]{6,12}$/` 失败一律 404 | 越界输入不应泄漏 DB 内部状态 | 区分 400/404(增加实现成本) |
| 14:25 | Web 端短链用 `<a target="_blank" rel="noopener">` 直接打开 /links/{code} | 浏览器自动 302 重定向满足"自动跳转"需求,不需前端解析 | 解析 Location 头 + JS window.location |
| 14:30 | docker compose up --build 跑全链路 + public-tests profile | 评测就是这条命令,本机验证即可信 | 单独 node 启动(只是辅助) |
| 14:35 | 把 1000 条并发压测与持久化压测写成 tests/stress.mjs / tests/edge.mjs,不入正式测试集 | 比赛评测只看 tests/public/run.mjs,自测脚本便于本地拿分验证 | 让自测脚本也跑在容器内 |
