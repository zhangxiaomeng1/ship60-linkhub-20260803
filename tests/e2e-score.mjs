// Real-browser E2E scorer for Ship60 #001 LinkHub — 100-point rubric.
// Uses Playwright Chromium against the running docker stack:
//   Web:  http://127.0.0.1:5173
//   API:  http://127.0.0.1:3000
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { writeFileSync } from "node:fs";

const WEB = process.env.WEB_URL || "http://127.0.0.1:5173";
const API = process.env.API_URL || "http://127.0.0.1:3000";
const SHOT_DIR = new URL("./e2e-screenshots/", import.meta.url).pathname;
mkdirSync(SHOT_DIR, { recursive: true });

const results = [];
const shots = {}; // name -> base64 png
function record(name, max, pass, detail) {
  results.push({ name, max, pass, detail, score: pass ? max : 0 });
}
async function shot(page, name, full = false) {
  const file = `${SHOT_DIR}${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  shots[name] = readFileSync(file).toString("base64");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiGet(path) {
  const r = await fetch(API + path);
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function apiPost(path, body) {
  const r = await fetch(API + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
page.on("console", () => {});

try {
  // ---------- 1. Health check (5) ----------
  const h = await apiGet("/health");
  record("健康检查", 5, h.status === 200 && h.body?.ok === true,
    `GET /health -> ${h.status} ${JSON.stringify(h.body)}`);
  const hp = await ctx.newPage();
  await hp.goto(API + "/health");
  await shot(hp, "01-health");
  await hp.close();

  // ---------- 10. Web accessible (5) ----------
  await page.goto(WEB, { waitUntil: "networkidle" });
  await sleep(400);
  const title = await page.title();
  const hasInput = await page.getByTestId("url-input").count();
  record("Web 可访问", 5, title.length > 0 && hasInput > 0,
    `页面标题="${title}", url-input 存在=${hasInput > 0}`);
  await shot(page, "02-web-dashboard");

  // ---------- 2. Create link (15) ----------
  const TARGET = "https://www.example.com/ship60-campaign/landing-page?ref=webinar";
  await page.getByTestId("url-input").fill(TARGET);
  await page.getByTestId("create-button").click();
  await page.waitForSelector('[data-testid="link-row"]', { timeout: 5000 });
  const created = await apiGet("/links");
  const top = created.body?.[0];
  const createdOk = top && top.url === TARGET && typeof top.code === "string" && top.code.length > 0;
  record("创建链接", 15, !!createdOk,
    createdOk ? `POST /links -> code="${top.code}", url 匹配` : `创建失败: ${JSON.stringify(created.body)}`);
  await shot(page, "03-create-link");

  // ---------- 3. List query (8) ----------
  const listOk = Array.isArray(created.body) && created.body.length >= 1 &&
    created.body[0].code === top.code;
  record("列表查询", 8, listOk,
    `GET /links 返回 ${created.body?.length} 条, 首条 code="${created.body?.[0]?.code}"`);

  // ---------- 4. 302 redirect (12) ----------
  const code = top.code;
  const redirPage = await ctx.newPage();
  let resp = null;
  try {
    resp = await redirPage.goto(API + "/links/" + code, { waitUntil: "domcontentloaded", timeout: 15000 });
  } catch (_) { /* 目标站无外网时仍视为已 302 跳转 */ }
  const finalUrl = redirPage.url();
  const status302 = resp?.status() === 302 || finalUrl === TARGET;
  record("302 跳转", 12, finalUrl === TARGET,
    `浏览器访问 /links/${code} -> 最终落地 "${finalUrl}" (期望 "${TARGET}")`);
  await shot(redirPage, "04-redirect-302");
  await redirPage.close();

  // ---------- 5. Click count (10) ----------
  const afterClick = await apiGet("/links/" + code + "?probe=1").catch(() => null);
  // clicks already incremented by the redirect above; read list
  const listNow = await apiGet("/links");
  const nowTop = listNow.body?.find((l) => l.code === code);
  const clicksOk = nowTop && nowTop.clicks >= 1;
  record("点击计数", 10, !!clicksOk,
    `访问 /links/${code} 后 clicks=${nowTop?.clicks} (期望 >=1)`);
  await shot(page, "05-click-count");

  // ---------- 6. Disable / Enable (10) ----------
  await page.getByTestId("status-toggle").first().click();
  await page.waitForTimeout(500);
  let listD = await apiGet("/links");
  let dTop = listD.body?.find((l) => l.code === code);
  const disabledOk = dTop && dTop.status === "disabled";
  // visit while disabled -> should 404
  const rp = await ctx.newPage();
  const respD = await rp.goto(API + "/links/" + code, { waitUntil: "load" });
  const disabled404 = respD?.status() === 404;
  await rp.close();
  // re-enable
  await page.getByTestId("status-toggle").first().click();
  await page.waitForTimeout(500);
  const listE = await apiGet("/links");
  const eTop = listE.body?.find((l) => l.code === code);
  const enabledOk = eTop && eTop.status === "active";
  record("禁用/启用", 10, disabledOk && disabled404 && enabledOk,
    `禁用后 status=${dTop?.status} 访问返回 ${respD?.status()}; 重新启用后 status=${eTop?.status}`);
  await shot(page, "06-disable-enable");

  // ---------- 7. Input validation (10) ----------
  await page.getByTestId("url-input").fill("not-a-url");
  await page.getByTestId("create-button").click();
  await page.waitForSelector('[data-testid="error-message"]', { timeout: 5000 });
  const errText = (await page.getByTestId("error-message").textContent())?.trim();
  // also test ftp scheme
  await page.getByTestId("url-input").fill("ftp://example.com/x");
  await page.getByTestId("create-button").click();
  await page.waitForTimeout(400);
  const errText2 = (await page.getByTestId("error-message").textContent())?.trim();
  const validOk = !!errText && !!errText2;
  record("输入校验", 10, validOk,
    `非法URL报错1="${errText}"; 非法scheme报错2="${errText2}"`);
  await shot(page, "07-input-validation");

  // ---------- 8. 1000 unique codes (10) ----------
  const N = 1000;
  const promises = [];
  for (let i = 0; i < N; i++) {
    promises.push(fetch(API + "/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: `https://uniq.example.com/${i}` }),
    }).then((r) => r.json()));
  }
  const createdBatch = await Promise.all(promises);
  const codes = createdBatch.map((c) => c.code).filter(Boolean);
  const unique = new Set(codes).size;
  record("1000 条唯一性", 10, unique === N,
    `批量创建 ${N} 条, 唯一 code 数=${unique} (期望 ${N})`);
  await shot(page, "08-unique-1000");

  // ---------- 9. SQLite persistence across restart (15) ----------
  const before = await apiGet("/links");
  const beforeCount = before.body?.length ?? -1;
  const probeCode = top.code;
  // restart only the api container
  const { execSync } = await import("node:child_process");
  execSync("docker compose stop api", { cwd: process.env.PROJECT_DIR, stdio: "ignore" });
  // wait for api to come back healthy
  execSync("docker compose up -d api", { cwd: process.env.PROJECT_DIR, stdio: "ignore" });
  let healthy = false;
  for (let i = 0; i < 30; i++) {
    const r = await fetch(API + "/health").then((x) => x.ok).catch(() => false);
    if (r) { healthy = true; break; }
    await sleep(1000);
  }
  const after = await apiGet("/links");
  const afterCount = after.body?.length ?? -1;
  const probeStill = after.body?.some((l) => l.code === probeCode);
  const persistOk = healthy && afterCount === beforeCount && probeStill;
  record("SQLite 重启持久化", 15, persistOk,
    `重启前 ${beforeCount} 条, 重启后 ${afterCount} 条, probe(${probeCode})仍在=${probeStill}, 健康=${healthy}`);
  const pp = await ctx.newPage();
  await pp.goto(WEB, { waitUntil: "networkidle" });
  await sleep(400);
  await shot(pp, "09-persistence", false);
  await pp.close();
} catch (e) {
  record("脚本异常", 0, false, String(e?.stack || e));
} finally {
  await browser.close();
}

const total = results.reduce((s, r) => s + r.score, 0);
const maxTotal = results.reduce((s, r) => s + r.max, 0);

// ---------- Build HTML report ----------
const SHOT_KEY = {
  "健康检查": "01-health",
  "Web 可访问": "02-web-dashboard",
  "创建链接": "03-create-link",
  "列表查询": "03-create-link",
  "302 跳转": "04-redirect-302",
  "点击计数": "05-click-count",
  "禁用/启用": "06-disable-enable",
  "输入校验": "07-input-validation",
  "1000 条唯一性": "08-unique-1000",
  "SQLite 重启持久化": "09-persistence",
};
const rows = results.map((r) => {
  const cls = r.pass ? "pass" : "fail";
  const shotHtml = shots[SHOT_KEY[r.name]] || "";
  const img = shotHtml
    ? `<img src="data:image/png;base64,${shotHtml}" alt="${r.name}" />`
    : `<div class="noshot">（无截图）</div>`;
  return `<div class="item">
    <div class="meta">
      <span class="name">${r.name}</span>
      <span class="score ${cls}">${r.score} / ${r.max}</span>
    </div>
    <div class="detail">${r.detail}</div>
    <div class="shot">${img}</div>
  </div>`;
}).join("");

const html = `<!doctype html>
<html lang="zh">
<head><meta charset="utf-8"/>
<title>LinkHub E2E 评分报告</title>
<style>
  :root{--bg:#0d1117;--card:#161b22;--line:#30363d;--ok:#2ea043;--bad:#f85149;--txt:#e6edf3;--sub:#8b949e}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--txt);font:14px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;padding:28px}
  h1{margin:0 0 4px}
  .sub{color:var(--sub);margin-bottom:20px}
  .total{font-size:34px;font-weight:800;margin:10px 0 24px}
  .total b{color:var(--ok)}
  .item{border:1px solid var(--line);border-radius:12px;background:var(--card);margin-bottom:18px;overflow:hidden}
  .meta{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}
  .name{font-weight:700;font-size:16px}
  .score{font-weight:800;padding:4px 12px;border-radius:999px;font-size:14px}
  .score.pass{background:rgba(46,160,67,.18);color:var(--ok);border:1px solid var(--ok)}
  .score.fail{background:rgba(248,81,73,.18);color:var(--bad);border:1px solid var(--bad)}
  .detail{padding:10px 18px;color:var(--sub);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;white-space:pre-wrap}
  .shot{padding:0 18px 18px}
  .shot img{width:100%;border:1px solid var(--line);border-radius:8px;background:#fff}
  .noshot{color:var(--sub);padding:20px;text-align:center;border:1px dashed var(--line);border-radius:8px}
</style></head>
<body>
  <h1>LinkHub · 真实浏览器 E2E 评分报告</h1>
  <div class="sub">Playwright Chromium 驱动 · Web ${WEB} · API ${API}</div>
  <div class="total">总分 <b>${total}</b> / ${maxTotal}</div>
  ${rows}
</body></html>`;

const outPath = new URL("./e2e-report.html", import.meta.url).pathname;
writeFileSync(outPath, html);
console.log(`\n=== SCORE: ${total}/${maxTotal} ===`);
for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}  ${r.score}/${r.max}`);
console.log(`\nReport: ${outPath}`);
