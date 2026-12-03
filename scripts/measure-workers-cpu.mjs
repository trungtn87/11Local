import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { coldWorkerName, enableColdWorker } from "./cold-worker.mjs";

const resultPath = process.env.GAUFAMILY_BENCHMARK_RESULTS;
if (!resultPath) throw new Error("Set GAUFAMILY_BENCHMARK_RESULTS to a private output path");
if (process.env.GAUFAMILY_COLD_BUNDLE) await enableColdWorker();

const events = new Map();
const scripts = ["gaufamily-spa-benchmark", ...(process.env.GAUFAMILY_COLD_BUNDLE ? [coldWorkerName] : [])];
const tails = scripts.map(script => {
  const child = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "tail", script, "--format", "json"], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  let buffer = "";
  let json = "";
  child.stdout.setEncoding("utf8").on("data", chunk => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (line.startsWith("{")) json = line;
      else if (json) json += "\n" + line;
      if (!json || (line !== "}" && !(line.startsWith("{") && line.endsWith("}")))) continue;
      const event = JSON.parse(json);
      json = "";
      const request = event.event?.request;
      if (!request?.url || typeof event.cpuTime !== "number") continue;
      const id = new URL(request.url).searchParams.get("gau_sample");
      if (!id) continue;
      const entry = { cpu: event.cpuTime, outcome: event.outcome };
      const ray = request.headers?.["cf-ray"];
      if (ray) events.set(id + ":" + ray.split("-")[0], entry);
      events.set(id, entry);
    }
  });
  return child;
});

try {
  await sleep(3500);
  const run = spawn(process.execPath, ["scripts/check-workers.mjs"], { stdio: "inherit" });
  const [exitStatus] = await once(run, "exit");
  await sleep(4000);
  const { samples } = JSON.parse(readFileSync(resultPath, "utf8"));
  const groups = new Map();
  let missing = 0;
  for (const sample of samples) {
    const telemetry = (sample.ray && events.get(sample.trace + ":" + sample.ray.split("-")[0])) ?? events.get(sample.trace);
    if (!telemetry || !sample.isolate) {
      missing++;
      continue;
    }
    const key = sample.endpoint + "|" + sample.isolate;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...telemetry, status: sample.status });
  }
  const rows = Array.from(groups.entries()).map(([key, invocations]) => {
    const [endpoint, isolate] = key.split("|");
    const cpu = invocations.map(item => item.cpu).sort((a, b) => a - b);
    return {
      endpoint, isolate, count: cpu.length, p99Ms: cpu[Math.ceil(cpu.length * 0.99) - 1],
      maxMs: cpu.at(-1), limitErrors: invocations.filter(item => item.outcome === "exceededCpu" || item.outcome === "exceededMemory").length,
    };
  }).sort((a, b) => a.endpoint.localeCompare(b.endpoint) || a.isolate.localeCompare(b.isolate));
  const summary = { requested: samples.length, missing, rows };
  writeFileSync(resultPath + ".cpu.json", JSON.stringify(summary, null, 2));
  console.table(rows);
  console.log(`Matched ${samples.length - missing}/${samples.length} Cloudflare invocation traces`);
  if (exitStatus !== 0 || missing || rows.some(row => row.limitErrors || row.p99Ms >= 10)) process.exitCode = 1;
} finally {
  for (const child of tails) child.kill();
}
