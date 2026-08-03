import assert from "node:assert/strict";

const baseUrl = process.argv[2] ?? "http://localhost:3000";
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
  const body = await response.json();
  return body;
}

await test("health", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await json(response), { ok: true });
});

let created;

await test("create a valid short link", async () => {
  const url = `https://example.com/public-${Date.now()}`;
  const response = await fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  assert.equal(response.status, 201);
  created = await json(response);
  assert.equal(created.url, url);
  assert.match(created.code, /^[A-Za-z0-9_-]{6,12}$/);
  assert.equal(created.status, "active");
  assert.equal(created.clicks, 0);
});

await test("list contains the created link", async () => {
  assert.ok(created, "create test must pass first");
  const response = await fetch(`${baseUrl}/links`);
  assert.equal(response.status, 200);
  const links = await json(response);
  assert.ok(Array.isArray(links));
  assert.ok(links.some((link) => link.code === created.code));
});

await test("redirect points to the original URL", async () => {
  assert.ok(created, "create test must pass first");
  const response = await fetch(`${baseUrl}/links/${created.code}`, {
    redirect: "manual",
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), created.url);
});

console.log(`\nPublic tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

