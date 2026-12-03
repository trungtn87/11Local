import { readFileSync, writeFileSync } from "node:fs";

const target = process.argv[2];
if (target !== "staging" && target !== "production") throw new Error("Expected staging or production");
const databaseId = process.env.GAUFAMILY_D1_ID;
if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId ?? "") || /^0+-0+-0+-0+-0+$/.test(databaseId)) {
  throw new Error("Set GAUFAMILY_D1_ID to the database UUID for this environment");
}

const local = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
const name = `gaufamily-${target}`;
const production = target === "production";
const { GAUFAMILY_SITE_URL: siteUrl, GAUFAMILY_READ_ONLY: readOnly = "true" } = process.env;
const url = new URL(siteUrl);
if (url.protocol !== "https:" || url.href !== `${url.origin}/` ||
    (production ? url.hostname !== "gaufamily.io.vn" : [ "gaufamily.io.vn", "www.gaufamily.io.vn" ].includes(url.hostname))) {
  throw new Error("Set GAUFAMILY_SITE_URL to the HTTPS origin for this environment");
}
if (!["true", "false"].includes(readOnly)) throw new Error("GAUFAMILY_READ_ONLY must be true or false");
const config = {
  ...local,
  name,
  workers_dev: !production,
  preview_urls: false,
  vars: { SITE_URL: url.origin, GAUFAMILY_ENVIRONMENT: target, GAUFAMILY_READ_ONLY: readOnly },
  d1_databases: [{ ...local.d1_databases[0], database_name: name, database_id: databaseId }],
  r2_buckets: [{ ...local.r2_buckets[0], bucket_name: name }],
  triggers: { crons: ["*/15 * * * *"] },
  ...(production ? {
    routes: [
      { pattern: "gaufamily.io.vn", custom_domain: true },
      { pattern: "www.gaufamily.io.vn", custom_domain: true },
    ],
  } : {}),
};
writeFileSync(new URL("../wrangler.deployment.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
