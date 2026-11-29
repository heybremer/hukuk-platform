import { readFileSync } from "node:fs";
import pg from "pg";

const sql = readFileSync("db/schema.sql", "utf8");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(sql);
await client.end();
console.log("Veritabanı şeması uygulandı.");
