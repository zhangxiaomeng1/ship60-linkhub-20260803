import assert from "node:assert/strict";

const baseUrl = process.argv[2] ?? "http://127.0.0.1:3000";
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(`     ${error.message}`);
  }
}

async function json(response) {
  return response.json().catch(() => ({}));
}

await test("create rejects missing url", async () => {
  const res = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 422);
  const body = await json(res);
  assert.ok(typeof body.error === "string" && body.error.length > 0);
});

await test("create rejects non-string url", async () => {
  const res = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: 123 }),
  });
  assert.equal(res.status, 422);
});

await test("create rejects ftp url", async () => {
  const res = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: "ftp://example.com" }),
  });
  assert.equal(res.status, 422);
});

await test("create rejects too long url", async () => {
  const res = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: "https://x.com/" + "a".repeat(2048) }),
  });
  assert.equal(res.status, 422);
});

let created;

await test("create a link", async () => {
  const url = `https://example.com/edge-${Date.now()}`;
  const res = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  assert.equal(res.status, 201);
  created = await json(res);
  assert.equal(created.url, url);
  assert.match(created.code, /^[A-Za-z0-9_-]{6,12}$/);
});

await test("redirect returns 404 for disabled link", async () => {
  const patch = await fetch(`${baseUrl}/links/${created.code}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "disabled" }),
  });
  assert.equal(patch.status, 200);
  const res = await fetch(`${baseUrl}/links/${created.code}`, {
    redirect: "manual",
  });
  assert.equal(res.status, 404);
});

await test("re-enable link and redirect works", async () => {
  const patch = await fetch(`${baseUrl}/links/${created.code}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "active" }),
  });
  assert.equal(patch.status, 200);
  const res = await fetch(`${baseUrl}/links/${created.code}`, {
    redirect: "manual",
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), created.url);
});

await test("click count increments", async () => {
  const before = await fetch(`${baseUrl}/links`).then(json);
  const link = before.find((l) => l.code === created.code);
  const clicksBefore = link.clicks;
  await fetch(`${baseUrl}/links/${created.code}`, { redirect: "manual" });
  const after = await fetch(`${baseUrl}/links`).then(json);
  const linkAfter = after.find((l) => l.code === created.code);
  assert.equal(linkAfter.clicks, clicksBefore + 1);
});

await test("status patch rejects invalid status", async () => {
  const res = await fetch(`${baseUrl}/links/${created.code}/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "banned" }),
  });
  assert.equal(res.status, 422);
});

await test("status patch returns 404 for unknown code", async () => {
  const res = await fetch(`${baseUrl}/links/notexist/status`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "disabled" }),
  });
  assert.equal(res.status, 404);
});

await test("redirect returns 404 for unknown code", async () => {
  const res = await fetch(`${baseUrl}/links/notexist`, {
    redirect: "manual",
  });
  assert.equal(res.status, 404);
});

await test("concurrent unique code creation", async () => {
  const url = "https://example.com/concurrent";
  const count = 100;
  const promises = Array.from({ length: count }, () =>
    fetch(`${baseUrl}/links`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
    }).then(json),
  );
  const results = await Promise.all(promises);
  const codes = results.map((r) => r.code);
  const unique = new Set(codes);
  assert.equal(unique.size, count, "all generated codes must be unique");
});

console.log(`\nEdge tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
