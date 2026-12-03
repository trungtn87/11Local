import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    PHOTOS: R2Bucket;
  }
}

type Value = string | number | boolean | null;

export function db() {
  return getCloudflareContext().env.DB;
}

export function photoBucket() {
  return getCloudflareContext().env.PHOTOS;
}

export function statement(sql: string, values: Value[] = []) {
  return db().prepare(sql).bind(...values.map(value => typeof value === "boolean" ? Number(value) : value));
}

export async function query<Row = Record<string, unknown>>(sql: string, values: Value[] = []) {
  return (await statement(sql, values).all<Row>()).results;
}
