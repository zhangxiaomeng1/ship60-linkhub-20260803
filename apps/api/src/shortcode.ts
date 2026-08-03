import { customAlphabet } from "nanoid";
import { db } from "./db.js";

const CODE_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const generateCode = customAlphabet(CODE_ALPHABET, 7);

const CODE_PATTERN = /^[A-Za-z0-9_-]{6,12}$/;

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

type UrlValidation =
  | { ok: true; url: string }
  | { ok: false; error: string };

export function validateTargetUrl(input: unknown): UrlValidation {
  if (typeof input !== "string") {
    return { ok: false, error: "url must be a string" };
  }
  if (input.length === 0) {
    return { ok: false, error: "url is required" };
  }
  if (input.length > 2048) {
    return { ok: false, error: "url must be 2048 characters or fewer" };
  }
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, error: "url is not a valid URL" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "url must use http or https" };
  }
  return { ok: true, url: parsed.toString() };
}

const MAX_INSERT_ATTEMPTS = 20;

export function createLinkRow(targetUrl: string): { code: string } {
  const insert = db.prepare(
    "INSERT INTO links (code, url, status, clicks, created_at, updated_at) VALUES (?, ?, 'active', 0, ?, ?)",
  );
  for (let attempt = 0; attempt < MAX_INSERT_ATTEMPTS; attempt += 1) {
    const code = generateCode();
    const now = new Date().toISOString();
    try {
      insert.run(code, targetUrl, now, now);
      return { code };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!message.toLowerCase().includes("unique") && !message.includes("UNIQUE")) {
        throw err;
      }
    }
  }
  throw new Error("failed to allocate a unique short code after retries");
}
