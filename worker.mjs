import next from "./.open-next/worker.js";
import { timingSafeEqual } from "node:crypto";

const privateResponse = { "Cache-Control": "private, no-store" };
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

function stagingLogin(request, password) {
  if (!password) return new Response("Staging access is being configured", { status: 503, headers: privateResponse });
  const allowed = Buffer.from("Basic " + Buffer.from(`gaufamily:${password}`).toString("base64"));
  const supplied = Buffer.from(request.headers.get("Authorization") ?? "");
  if (allowed.length === supplied.length && timingSafeEqual(allowed, supplied)) return null;
  return new Response("Staging authentication required", {
    status: 401,
    headers: { ...privateResponse, "WWW-Authenticate": 'Basic realm="Gia Dinh Gau staging", charset="UTF-8"' },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "www.gaufamily.io.vn") {
      url.hostname = "gaufamily.io.vn";
      url.protocol = "https:";
      return Response.redirect(url, 308);
    }

    if (env.GAUFAMILY_ENVIRONMENT === "staging" && url.pathname !== "/api/monitor/resources") {
      const access = stagingLogin(request, env.GAUFAMILY_STAGING_PASSWORD);
      if (access) return access;
    }

    if (env.GAUFAMILY_READ_ONLY === "true" &&
      (!safeMethods.has(request.method) || url.pathname.startsWith("/api/auth/google/"))) {
      return Response.json({ error: "Đang bảo trì. Vui lòng thử lại sau." }, { status: 503, headers: privateResponse });
    }

    if (!safeMethods.has(request.method) && url.pathname.startsWith("/api/")) {
      const origin = request.headers.get("Origin");
      if ((origin && origin !== url.origin) || request.headers.get("Sec-Fetch-Site") === "cross-site") {
        return Response.json({ error: "Yêu cầu khác nguồn không hợp lệ" }, { status: 403, headers: privateResponse });
      }
    }

    const response = await next.fetch(request, env, ctx);
    if (env.GAUFAMILY_ENVIRONMENT === "staging" || /^\/api\/(admin|auth)(\/|$)/.test(url.pathname) ||
        /^\/(admin|tai-khoan|dong-gop)(\/|$)/.test(url.pathname)) {
      const result = new Response(response.body, response);
      result.headers.set("Cache-Control", "private, no-store");
      return result;
    }
    return response;
  },

  async scheduled(_controller, env) {
    if (env.GAUFAMILY_READ_ONLY === "true") return;
    // Abandon first, then delete. A late upload can no longer publish a row.
    await env.DB.batch([
      env.DB.prepare(`UPDATE family_photo_uploads SET state='abandoned'
        WHERE photo_id IN (
          SELECT photo_id FROM family_photo_uploads WHERE state='pending'
            AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day') LIMIT 25
        ) RETURNING object_key`).bind(),
      env.DB.prepare(`INSERT INTO family_photo_deletions(object_key)
        SELECT object_key FROM family_photo_uploads WHERE state='abandoned' AND cleaned_at IS NULL
        LIMIT 25 ON CONFLICT(object_key) DO NOTHING`).bind(),
    ]);
    const { results } = await env.DB.prepare("SELECT object_key FROM family_photo_deletions ORDER BY object_key LIMIT 25").all();
    if (!results.length) return;
    const keys = results.map(row => row.object_key);
    await env.PHOTOS.delete(keys);
    const statements = keys.flatMap(key => [
      env.DB.prepare("UPDATE family_photo_uploads SET cleaned_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE object_key=?1 AND state='abandoned'").bind(key),
      env.DB.prepare("DELETE FROM family_photo_deletions WHERE object_key=?1").bind(key),
    ]);
    await env.DB.batch(statements);
  },
};
