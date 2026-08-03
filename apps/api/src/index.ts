import cors from "@fastify/cors";
import Fastify from "fastify";
import { db, type LinkRecord, type LinkStatus } from "./db.js";
import {
  createLinkRow,
  isValidCode,
  validateTargetUrl,
} from "./shortcode.js";

type LinkResponse = Omit<LinkRecord, "id">;

const app = Fastify({ logger: true });
await app.register(cors, {
  origin: true,
  methods: ["GET", "HEAD", "POST", "PATCH", "OPTIONS"],
});

const selectColumns =
  "code, url, status, clicks, created_at, updated_at";

app.get("/health", async () => ({ ok: true }));

app.post("/links", async (request, reply) => {
  const body = (request.body ?? {}) as { url?: unknown };
  const result = validateTargetUrl(body.url);
  if (!result.ok) {
    return reply.code(422).send({ error: result.error });
  }
  const { code } = createLinkRow(result.url);
  const row = db
    .prepare(`SELECT ${selectColumns} FROM links WHERE code = ?`)
    .get(code) as LinkResponse;
  return reply.code(201).send(row);
});

app.get("/links", async () => {
  const rows = db
    .prepare(
      `SELECT ${selectColumns} FROM links ORDER BY datetime(created_at) DESC, id DESC`,
    )
    .all() as LinkResponse[];
  return rows;
});

app.get("/links/:code", async (request, reply) => {
  const { code } = request.params as { code: string };
  if (!isValidCode(code)) {
    return reply.code(404).send({ error: "not found" });
  }
  const now = new Date().toISOString();
  const result = db
    .prepare(
      "UPDATE links SET clicks = clicks + 1, updated_at = ? WHERE code = ? AND status = 'active'",
    )
    .run(now, code);
  if (result.changes === 0) {
    return reply.code(404).send({ error: "not found" });
  }
  const row = db
    .prepare(`SELECT ${selectColumns} FROM links WHERE code = ?`)
    .get(code) as LinkResponse;
  return reply
    .code(302)
    .header("Location", row.url)
    .send();
});

app.patch("/links/:code/status", async (request, reply) => {
  const { code } = request.params as { code: string };
  if (!isValidCode(code)) {
    return reply.code(404).send({ error: "not found" });
  }
  const body = (request.body ?? {}) as { status?: unknown };
  if (body.status !== "active" && body.status !== "disabled") {
    return reply
      .code(422)
      .send({ error: "status must be 'active' or 'disabled'" });
  }
  const status = body.status as LinkStatus;
  const now = new Date().toISOString();
  const result = db
    .prepare("UPDATE links SET status = ?, updated_at = ? WHERE code = ?")
    .run(status, now, code);
  if (result.changes === 0) {
    return reply.code(404).send({ error: "not found" });
  }
  const row = db
    .prepare(`SELECT ${selectColumns} FROM links WHERE code = ?`)
    .get(code) as LinkResponse;
  return reply.code(200).send(row);
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ host: "0.0.0.0", port });
