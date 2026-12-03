import { timingSafeEqual } from "node:crypto";
import { api } from "./src/app/api/router.ts";
import { publicSiteOrigin } from "./src/lib/public-seo.ts";

const privateResponse = { "Cache-Control": "private, no-store" };
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
let firstInvocation = true;

function seo(pathname) {
  const origin = publicSiteOrigin();
  if (pathname === "/robots.txt") {
    const disallowed = ["/api/", "/admin", "/tai-khoan", "/dang-nhap", "/dong-gop"];
    const policy = ["User-agent: *", "Allow: /", ...disallowed.map(path => `Disallow: ${path}`), `Sitemap: ${origin}/sitemap.xml`];
    return new Response(policy.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const paths = ["/", "/album", "/ban-do", "/dong-thoi-gian"];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${origin}${path}</loc><changefreq>weekly</changefreq></url>`).join("")}</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}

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

async function handle(request, env) {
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

    const path = url.pathname.replace(/\/+$/, "") || "/";
    const isApi = path === "/api" || path.startsWith("/api/");
    if (env.GAUFAMILY_BENCHMARK_GENERATION &&
        request.headers.get("X-Gaufamily-Benchmark-Generation") !== env.GAUFAMILY_BENCHMARK_GENERATION) {
      return new Response(null, { status: 409, headers: privateResponse });
    }
    if (isApi && env.GAUFAMILY_READ_ONLY === "true" &&
      (!safeMethods.has(request.method) || path.startsWith("/api/auth/google/"))) {
      return Response.json({ error: "Đang bảo trì. Vui lòng thử lại sau." }, { status: 503, headers: privateResponse });
    }

    if (!safeMethods.has(request.method) && isApi) {
      const origin = request.headers.get("Origin");
      if ((origin && origin !== url.origin) || request.headers.get("Sec-Fetch-Site") === "cross-site") {
        return Response.json({ error: "Yêu cầu khác nguồn không hợp lệ" }, { status: 403, headers: privateResponse });
      }
    }

    if (path === "/map") {
      url.pathname = "/ban-do";
      return Response.redirect(url, 308);
    }
    if (path === "/robots.txt" || path === "/sitemap.xml") return seo(path);
    if (!isApi) return env.ASSETS.fetch(request);
    return api(request, path);
}

export default {
  async fetch(request, env) {
    const cold = firstInvocation;
    firstInvocation = false;
    let response;
    try {
      response = await handle(request, env);
    } catch (error) {
      console.error("Worker request failed", error instanceof Error ? error.name : "unknown");
      response = Response.json({ error: "Không thể hoàn tất yêu cầu" }, { status: 500, headers: privateResponse });
    }
    const url = new URL(request.url);
    const privatePath = /^\/api\/(admin|auth)(\/|$)/.test(url.pathname);
    const staging = env.GAUFAMILY_ENVIRONMENT === "staging";
    if (!staging && !privatePath && request.method !== "HEAD") return response;
    if (request.method === "HEAD") await response.body?.cancel();
    const result = new Response(request.method === "HEAD" ? null : response.body, response);
    if (staging || privatePath) result.headers.set("Cache-Control", "private, no-store");
    if (staging && env.GAUFAMILY_BENCHMARK === "true") {
      result.headers.set("X-Gaufamily-Isolate", cold ? "cold" : "warm");
      if (env.GAUFAMILY_BENCHMARK_GENERATION) {
        result.headers.set("X-Gaufamily-Benchmark-Generation", env.GAUFAMILY_BENCHMARK_GENERATION);
      }
    }
    return result;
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
