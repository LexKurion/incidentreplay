import { readFile, writeFile } from "node:fs/promises";
import { flagValue, parseFlags, writeJson } from "./core.ts";
import { IncidentReplayStore, type IncidentInput } from "./index.ts";

export async function main(args = process.argv.slice(2)): Promise<void> {
  const { positional, flags } = parseFlags(args);
  const command = positional[0];
  if (!command || command === "help" || flags.has("help")) {
    process.stdout.write("Usage: incidentreplay <ingest|search|show|timeline|postmortem> [args] [--db path] [--json]\n");
    return;
  }
  const store = new IncidentReplayStore(flagValue(flags, "db") ?? ".incidentreplay/incidents.sqlite");
  try {
    let output: unknown;
    if (command === "ingest") {
      const path = positional[1];
      if (!path) throw new Error("ingest requires an incident JSON file");
      const data = JSON.parse(await readFile(path, "utf8")) as IncidentInput | IncidentInput[];
      output = Array.isArray(data) ? data.map(incident => store.ingest(incident)) : store.ingest(data);
    } else if (command === "search") {
      if (!positional[1]) throw new Error("search requires a query");
      output = store.search(positional.slice(1).join(" "));
    } else if (command === "show" || command === "timeline") {
      if (!positional[1]) throw new Error(`${command} requires an incident id`);
      output = store.get(positional[1]);
      if (!output) throw new Error(`Unknown incident: ${positional[1]}`);
      if (command === "timeline") output = (output as { events: unknown[] }).events;
    } else if (command === "postmortem") {
      if (!positional[1]) throw new Error("postmortem requires an incident id");
      const markdown = store.postmortem(positional[1]);
      const outPath = flagValue(flags, "out");
      if (outPath) await writeFile(outPath, markdown, "utf8");
      else process.stdout.write(markdown);
      return;
    } else {
      throw new Error(`Unknown command: ${command}`);
    }
    if (flags.has("json") || command !== "ingest") writeJson(output);
    else process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  } finally {
    store.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  });
}
