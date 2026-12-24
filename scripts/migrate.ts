/** Runs each new file in db/ once, in order. Does nothing when no database is connected. */
import { readdirSync, readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.log("No DATABASE_URL, so there are no tables to create.");
  process.exit(0);
}

const pool = new Pool({ connectionString: url });
const db = await pool.connect();
try {
  await db.query("begin");
  // Two builds at the same time must not run the same file twice.
  await db.query("select pg_advisory_xact_lock(20261225)");
  await db.query("create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())");
  const done = new Set((await db.query<{ name: string }>("select name from migrations")).rows.map((r) => r.name));
  for (const name of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await db.query(readFileSync(`db/${name}`, "utf8"));
    await db.query("insert into migrations (name) values ($1)", [name]);
    console.log(`Ran ${name}`);
  }
  await db.query("commit");
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  db.release();
  await pool.end();
}
