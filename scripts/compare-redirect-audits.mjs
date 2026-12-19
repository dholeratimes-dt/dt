import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const [beforeFile, afterFile, output = "artifacts/redirect-audit/comparison"] = process.argv.slice(2);
if (!beforeFile || !afterFile) throw new Error("Usage: node scripts/compare-redirect-audits.mjs <before.json> <after.json> [output-prefix]");
const before = JSON.parse(await readFile(beforeFile, "utf8"));
const after = JSON.parse(await readFile(afterFile, "utf8"));
if (!before.complete || !after.complete) throw new Error("Both audits must finish discovery before comparing results.");

const afterByUrl = new Map(after.urls.map((result) => [result.url, result]));
const verification = after.simulatedPublicHosts ? "Local production server with public Host/protocol simulation; deployment pending" : after.origin;
const rows = before.urls.filter((result) => result.hops > 1 || result.finalStatus >= 400).map((previous) => {
  const current = afterByUrl.get(previous.url);
  const healthy = current && !current.error && current.finalStatus === 200 && current.hops <= 1;
  return {
    url: previous.url,
    beforeHops: previous.hops,
    afterHops: current?.hops,
    beforeStatus: previous.finalStatus,
    finalStatus: current?.finalStatus,
    finalUrl: current?.finalUrl,
    outcome: healthy ? previous.hops > 1 ? "chain-resolved" : "destination-repaired" : "unresolved",
    error: current?.error || (!current ? "Not checked in after audit" : undefined),
    verification,
  };
});
const report = {
  before: { file: beforeFile, checkedAt: before.checkedAt, checked: before.checked, counts: before.counts },
  after: { file: afterFile, checkedAt: after.checkedAt, checked: after.checked, counts: after.counts },
  verification,
  resolvedChains: rows.filter((row) => row.outcome === "chain-resolved").length,
  repairedDestinations: rows.filter((row) => row.beforeStatus >= 400 && row.outcome !== "unresolved").length,
  unresolved: rows.filter((row) => row.outcome === "unresolved").length,
  urls: rows,
};
const csv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
const columns = ["url", "beforeHops", "afterHops", "beforeStatus", "finalStatus", "finalUrl", "outcome", "error", "verification"];
const csvFor = (entries) => [columns, ...entries.map((row) => columns.map((key) => row[key]))]
  .map((row) => row.map(csv).join(",")).join("\n") + "\n";
await mkdir(resolve(output, ".."), { recursive: true });
await writeFile(`${output}.json`, JSON.stringify(report, null, 2) + "\n");
await writeFile(`${output}-resolved.csv`, csvFor(rows.filter((row) => row.outcome !== "unresolved")));
await writeFile(`${output}-unresolved.csv`, csvFor(rows.filter((row) => row.outcome === "unresolved")));
console.log(JSON.stringify({ ...report, urls: undefined }, null, 2));
