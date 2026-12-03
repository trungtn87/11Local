import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

const port = 43927;
const origin = process.env.GAUFAMILY_SMOKE_ORIGIN ?? `http://127.0.0.1:${port}`;
const wrangler = "node_modules/wrangler/bin/wrangler.js";
const local = !process.env.GAUFAMILY_SMOKE_ORIGIN;
const fixture = { user: randomUUID(), secret: randomUUID(), adminPassword: randomUUID() };
if (local) {
  const seed = spawnSync(process.execPath, [wrangler, "d1", "execute", "DB", "--local", "--command",
    `INSERT INTO users(id,google_sub,email,display_name,family_access_status)
     VALUES ('${fixture.user}','${fixture.user}','fixture@example.invalid','Fixture','approved')`,
  ], { encoding: "utf8" });
  if (seed.status !== 0) throw new Error(seed.stderr || "Could not seed local D1 fixture");
}
const child = local ? spawn(process.execPath, [
  wrangler, "dev", "--port", String(port),
  "--var", `USER_SESSION_SECRET:${fixture.secret}`,
  "--var", `ADMIN_SESSION_SECRET:${fixture.secret}`,
  "--var", `ADMIN_PASSWORD:${fixture.adminPassword}`,
], { stdio: ["ignore", "pipe", "pipe"] }) : null;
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

async function jsonRequest(path, method, value, cookie = "") {
  return request(path, { method, headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(value) });
}

async function checkLocalWrites() {
  const payload = Buffer.from(JSON.stringify({
    id: fixture.user, email: "fixture@example.invalid", name: "Fixture", avatarUrl: null,
    exp: Math.floor(Date.now() / 1000) + 60,
  })).toString("base64url");
  const signed = createHmac("sha256", fixture.secret).update(payload).digest("base64url");
  const user = `11local_user=${payload}.${signed}`;
  const login = await jsonRequest("/api/admin/session", "POST", { password: fixture.adminPassword });
  assert.equal(login.status, 200);
  assert.match(login.headers.get("Set-Cookie"), /HttpOnly/i);
  const admin = login.headers.get("Set-Cookie").split(";")[0];

  const batch = randomUUID();
  const contribution = { request_id: batch, album: { mode: "new", title: "Fixture album" }, place: { mode: "none" }, milestone: { mode: "none" } };
  const results = await Promise.all([1, 2].map(() =>
    jsonRequest("/api/family/contributions", "POST", contribution, user)));
  for (const result of results) assert.equal(result.status, 201);
  const [links, retry] = await Promise.all(results.map(response => response.json()));
  assert.deepEqual(links, retry);

  const bytes = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64");
  const key = randomUUID();
  function photoUpload() {
    const body = new FormData();
    body.set("upload_id", key);
    body.set("album_id", links.album_id);
    body.set("batch_id", batch);
    body.set("image", new Blob([bytes], { type: "image/webp" }), "fixture.webp");
    return request("/api/photos", { method: "POST", body, headers: { Cookie: user } });
  }
  const upload = await photoUpload();
  assert.equal(upload.status, 201);
  const { id } = await upload.json();
  const repeated = await photoUpload();
  assert.equal(repeated.status, 201);
  assert.equal((await repeated.json()).id, id);

  const photoUrl = `/api/photos/${id}`;
  const image = await request(photoUrl);
  assert.equal(image.status, 200);
  assert.equal(createHash("sha256").update(Buffer.from(await image.arrayBuffer())).digest("hex"),
    createHash("sha256").update(bytes).digest("hex"));
  const etag = { "If-None-Match": image.headers.get("ETag") };
  assert.equal((await request(photoUrl, { headers: etag })).status, 304);
  assert.equal((await jsonRequest(photoUrl + "/comments", "POST", { body: "Fixture comment" }, user)).status, 201);

  const album = { type: "album", id: links.album_id };
  assert.equal((await jsonRequest("/api/admin/family", "PATCH", { ...album, restore: false }, admin)).status, 200);
  assert.equal((await request(photoUrl, { headers: etag })).status, 404);
  assert.equal((await jsonRequest("/api/admin/family", "PATCH", { ...album, restore: true }, admin)).status, 200);
  assert.equal((await request(photoUrl)).status, 200);
  assert.equal((await jsonRequest(`/api/admin/users/${fixture.user}`, "PATCH", { status: "blocked" }, admin)).status, 200);
  assert.equal((await photoUpload()).status, 401);
  assert.equal((await request(`/api/admin/photos/${id}`, { method: "DELETE", headers: { Cookie: admin } })).status, 200);
  assert.equal((await request(photoUrl, { headers: etag })).status, 404);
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
  if (local) await checkLocalWrites();
  console.log("Workers smoke passed");
} catch (error) {
  console.error(error, logs);
  process.exitCode = 1;
} finally {
  child?.kill("SIGTERM");
}
