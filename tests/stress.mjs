import assert from "node:assert/strict";

const baseUrl = process.argv[2] ?? "http://127.0.0.1:3000";
const N = Number(process.argv[3] ?? 1000);

console.log(`Stress: creating ${N} unique links…`);
const t0 = Date.now();
const promises = Array.from({ length: N }, (_, i) =>
  fetch(`${baseUrl}/links`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: `https://example.com/stress/${i}` }),
  }).then((res) => res.json()),
);
const results = await Promise.all(promises);
const codes = new Set(results.map((r) => r.code));
console.log(`Created ${codes.size} unique codes in ${Date.now() - t0}ms`);
assert.equal(codes.size, N, `expected ${N} unique codes, got ${codes.size}`);

console.log("Verifying each code is reachable…");
let missing = 0;
for (const c of codes) {
  const r = await fetch(`${baseUrl}/links/${c}`, { redirect: "manual" });
  if (r.status !== 302) missing++;
}
console.log(`Missing/incorrect: ${missing}`);
assert.equal(missing, 0);

console.log("OK");
