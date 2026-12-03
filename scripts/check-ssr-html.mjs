import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const port = 43927;
const origin = process.env.GAUFAMILY_SMOKE_ORIGIN ?? `http://127.0.0.1:${port}`;
const child = process.env.GAUFAMILY_SMOKE_ORIGIN ? null : spawn(process.execPath, [
  "node_modules/wrangler/bin/wrangler.js", "dev", "--port", String(port),
], { stdio: ["ignore", "pipe", "pipe"] });
let logs = "";
child?.stdout.on("data", chunk => { logs = (logs + String(chunk)).slice(-4000); });
child?.stderr.on("data", chunk => { logs = (logs + String(chunk)).slice(-4000); });

async function request(path, init) {
  const headers = new Headers(init?.headers);
  if (process.env.GAUFAMILY_STAGING_PASSWORD) {
    headers.set("Authorization", "Basic " + Buffer.from(`gaufamily:${process.env.GAUFAMILY_STAGING_PASSWORD}`).toString("base64"));
  }
  return fetch(origin + path, { redirect: "manual", signal: AbortSignal.timeout(5000), ...init, headers });
}

try {
  let health;
  for (let attempt = 0; attempt < 40; attempt++) {
    health = await request("/api/monitor/resources").catch(() => null);
    if (health?.ok || child?.exitCode !== null && child) break;
    await sleep(500);
  }
  assert.equal(health?.status, 200);
  assert.deepEqual(await health.json(), { service: "nha-cua-gau", runtime: "cloudflare-workers", status: "ok" });

  for (const [path, pattern] of [
    ["/dang-nhap", /Gia đình Gấu[\s\S]*Google/],
    ["/chinh-sach-bao-mat", /Chính sách bảo mật/],
    ["/robots.txt", /sitemap.xml/],
    ["/album", /Album/],
    ["/ban-do", /Gấu/],
    ["/dong-thoi-gian", /Gấu/],
  ]) {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), pattern, path);
  }
  const session = await request("/api/auth/session");
  assert.match(session.headers.get("Cache-Control"), /no-store/);
  assert.equal((await session.json()).authenticated, false);
  assert.equal((await request("/api/admin/users")).status, 401);
  const writes = process.env.GAUFAMILY_SMOKE_READ_ONLY === "true" ? 503 : 401;
  assert.equal((await request("/api/photos", { method: "POST" })).status, writes);
  assert.equal((await request("/api/photos", { method: "POST", headers: { Origin: "https://example.invalid" } })).status,
    writes === 503 ? 503 : 403);
  assert.equal((await request("/dia-diem/legacy")).status, 404);
  console.log("Workers smoke passed");
} catch (error) {
  console.error(error, logs);
  process.exitCode = 1;
} finally {
  child?.kill("SIGTERM");
}
