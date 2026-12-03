import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

export const coldWorkerName = "gaufamily-spa-benchmark-cold";

function benchmarkConfig() {
  const config = JSON.parse(readFileSync("wrangler.benchmark.json", "utf8"));
  const [database] = config.d1_databases;
  const [bucket] = config.r2_buckets;
  const origin = new URL(process.env.GAUFAMILY_SMOKE_ORIGIN);
  if (config.name !== "gaufamily-spa-benchmark" || database.database_name !== config.name ||
      bucket.bucket_name !== config.name || origin.protocol !== "https:" ||
      !/^gaufamily-spa-benchmark\.[a-z0-9-]+\.workers\.dev$/.test(origin.hostname)) {
    throw new Error("Cold checks require only the dedicated fixture bindings and Worker origin");
  }
  origin.hostname = origin.hostname.replace(config.name, coldWorkerName);
  return { config, database, bucket, origin };
}

async function cloud(path, init) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!/^[a-f0-9]{32}$/.test(account ?? "") || !token) throw new Error("Cloudflare fixture credentials are missing");
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/${coldWorkerName}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error(`Cloudflare cold fixture provisioning failed (${response.status}, ${payload.errors?.map(error => error.code).join(",")})`);
  }
}

export async function refreshColdWorker() {
  const { config, database, bucket, origin } = benchmarkConfig();
  const generation = randomUUID();
  const variables = { ...config.vars, SITE_URL: origin.origin, GAUFAMILY_BENCHMARK_GENERATION: generation };
  const credentials = {
    GAUFAMILY_STAGING_PASSWORD: process.env.GAUFAMILY_STAGING_PASSWORD,
    ADMIN_PASSWORD: process.env.GAUFAMILY_FIXTURE_ADMIN_PASSWORD,
    ADMIN_SESSION_SECRET: process.env.GAUFAMILY_FIXTURE_SECRET,
    USER_SESSION_SECRET: process.env.GAUFAMILY_FIXTURE_SECRET,
    GOOGLE_CLIENT_ID: "gaufamily-synthetic-oauth-client",
    GOOGLE_CLIENT_SECRET: "gaufamily-synthetic-oauth-secret",
  };
  if (Object.values(credentials).some(value => !value)) throw new Error("Cold fixture secrets are missing");
  const form = new FormData();
  const metadata = {
    main_module: "worker.js",
    compatibility_date: config.compatibility_date,
    compatibility_flags: config.compatibility_flags,
    bindings: [
      { type: "d1", name: "DB", id: database.database_id },
      { type: "r2_bucket", name: "PHOTOS", bucket_name: bucket.bucket_name },
      ...Object.entries(variables).map(([name, text]) => ({ type: "plain_text", name, text })),
      ...Object.entries(credentials).map(([name, text]) => ({ type: "secret_text", name, text })),
    ],
  };
  form.set("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  const bundle = readFileSync(process.env.GAUFAMILY_COLD_BUNDLE, "utf8");
  form.set("worker.js", new Blob([`globalThis.gaufamilyColdFixtureGeneration=${JSON.stringify(generation)};\n`, bundle], {
    type: "application/javascript+module",
  }), "worker.js");
  await cloud("", { method: "PUT", body: form });
  return { origin, generation };
}

export async function enableColdWorker() {
  await refreshColdWorker();
  await cloud("/subdomain", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: true, previews_enabled: false }),
  });
}
