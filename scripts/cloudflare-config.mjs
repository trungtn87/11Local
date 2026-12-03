import { readFileSync, writeFileSync } from "node:fs";

const target = process.argv[2];
if (!["staging", "production", "benchmark"].includes(target)) throw new Error("Expected staging, production, or benchmark");
const databaseId = process.env.GAUFAMILY_D1_ID;
if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId ?? "") || /^0+-0+-0+-0+-0+$/.test(databaseId)) {
  throw new Error("Set GAUFAMILY_D1_ID to the database UUID for this environment");
}

const local = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
const benchmark = target === "benchmark";
const production = target === "production";
const reuseStaging = production && process.env.GAUFAMILY_PROMOTE_STAGING === "true";
const name = benchmark ? "gaufamily-spa-benchmark" : reuseStaging ? "gaufamily-staging" : `gaufamily-${target}`;
const { GAUFAMILY_SITE_URL: siteUrl, GAUFAMILY_READ_ONLY: readOnly = "true" } = process.env;
const url = new URL(siteUrl);
if (url.protocol !== "https:" || url.href !== `${url.origin}/` ||
    (production ? url.hostname !== "gaufamily.io.vn" : [ "gaufamily.io.vn", "www.gaufamily.io.vn" ].includes(url.hostname))) {
  throw new Error("Set GAUFAMILY_SITE_URL to the HTTPS origin for this environment");
}
if (!["true", "false"].includes(readOnly)) throw new Error("GAUFAMILY_READ_ONLY must be true or false");
if (benchmark && !url.hostname.startsWith(name + ".")) throw new Error("Benchmark requires its dedicated Worker origin");
const config = {
  ...local,
  name,
  workers_dev: !production,
  preview_urls: false,
  vars: {
    NODE_ENV: "production", SITE_URL: url.origin,
    GAUFAMILY_ENVIRONMENT: benchmark ? "staging" : target,
    GAUFAMILY_READ_ONLY: readOnly,
    ...(benchmark && { GAUFAMILY_BENCHMARK: "true" }),
  },
  assets: { ...local.assets, ...(!production && { run_worker_first: ["/*", "!/assets/*"] }) },
  d1_databases: [{ ...local.d1_databases[0], database_name: name, database_id: databaseId }],
  r2_buckets: [{ ...local.r2_buckets[0], bucket_name: name }],
  ...(benchmark
    ? { observability: { enabled: true, logs: { enabled: true, invocation_logs: true, head_sampling_rate: 1 } } }
    : { triggers: { crons: ["*/15 * * * *"] } }),
  ...(production ? {
    routes: [
      { pattern: "gaufamily.io.vn", custom_domain: true },
    ],
  } : {}),
};
writeFileSync(new URL(benchmark ? "../wrangler.benchmark.json" : "../wrangler.deployment.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
if (production) {
  const redirect = {
    name: "gaufamily-www-redirect",
    main: "www-redirect.mjs",
    compatibility_date: local.compatibility_date,
    workers_dev: false,
    preview_urls: false,
    routes: [{ pattern: "www.gaufamily.io.vn", custom_domain: true }],
  };
  writeFileSync(new URL("../wrangler.www.json", import.meta.url), JSON.stringify(redirect, null, 2) + "\n");
}
