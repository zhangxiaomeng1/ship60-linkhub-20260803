import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type LinkStatus = "active" | "disabled";

export type LinkRecord = {
  id: number;
  code: string;
  url: string;
  status: LinkStatus;
  clicks: number;
  created_at: string;
  updated_at: string;
};

const databasePath =
  process.env.DATABASE_PATH ?? new URL("../data/linkhub.db", import.meta.url).pathname;

mkdirSync(dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    url TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'disabled')),
    clicks INTEGER NOT NULL DEFAULT 0 CHECK (clicks >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

