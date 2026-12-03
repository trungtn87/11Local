import { env } from "cloudflare:workers";

type Value = string | number | boolean | null;

export function db() {
  return env.DB;
}

export function photoBucket() {
  return env.PHOTOS;
}

export function statement(sql: string, values: Value[] = []) {
  return db().prepare(sql).bind(...values.map(value => typeof value === "boolean" ? Number(value) : value));
}

export async function query<Row = Record<string, unknown>>(sql: string, values: Value[] = []) {
  return (await statement(sql, values).all<Row>()).results;
}
