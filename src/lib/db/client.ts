import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { initSchema } from "./schema";
import { seedIfEmpty } from "./seed";

const globalForDb = globalThis as unknown as {
  nbuLinkDb?: DatabaseSync;
};

export function getDb(): DatabaseSync {
  if (globalForDb.nbuLinkDb) {
    return globalForDb.nbuLinkDb;
  }

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "nbu-link.db");
  const db = new DatabaseSync(dbPath);
  initSchema(db);
  seedIfEmpty(db);

  globalForDb.nbuLinkDb = db;
  return db;
}
