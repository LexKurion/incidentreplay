import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type IncidentSource = "trace" | "deployment_failure" | "webhook_delivery" | "agent_decision" | string;
export interface IncidentEvent {
  timestamp?: string;
  type: string;
  summary: string;
  data?: Record<string, unknown>;
}
export interface IncidentInput {
  id?: string;
  title: string;
  service?: string;
  severity?: string;
  source: IncidentSource;
  occurredAt?: string;
  reproductionSteps?: string[];
  events: IncidentEvent[];
}
export interface IncidentRecord extends Required<Pick<IncidentInput, "id" | "title" | "service" | "severity" | "source" | "occurredAt" | "reproductionSteps">> {
  events: Array<Required<Pick<IncidentEvent, "timestamp" | "type" | "summary">> & Pick<IncidentEvent, "data">>;
}

// Offsets make timestamps compare wrongly as text, so order by the instant; unparseable values sort as 0.
const instant = (timestamp: unknown): number => Date.parse(String(timestamp)) || 0;

// Recorded text must not start new Markdown blocks or HTML tags in a postmortem.
const inline = (value: unknown): string => String(value).replace(/\s*[\r\n]+\s*/g, " ").replace(/</g, "&lt;");

export class IncidentReplayStore {
  private readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.function("instant", { deterministic: true }, instant);
    this.db.exec(`CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, service TEXT NOT NULL, severity TEXT NOT NULL,
      source TEXT NOT NULL, occurred_at TEXT NOT NULL, reproduction_steps TEXT NOT NULL
    ); CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
      timestamp TEXT NOT NULL, type TEXT NOT NULL, summary TEXT NOT NULL, data TEXT NOT NULL
    ); CREATE INDEX IF NOT EXISTS events_incident_time_idx ON events(incident_id,timestamp);`);
  }

  ingest(input: IncidentInput): IncidentRecord {
    if (!input.title?.trim() || !input.source?.trim() || !Array.isArray(input.events)) {
      throw new Error("title, source, and events array are required");
    }
    if (input.events.some(event => !event.type?.trim() || !event.summary?.trim())) {
      throw new Error("each event requires type and summary");
    }
    const record: IncidentRecord = {
      id: input.id ?? `inc-${crypto.randomUUID()}`,
      title: input.title,
      service: input.service ?? "unknown",
      severity: input.severity ?? "unknown",
      source: input.source,
      occurredAt: input.occurredAt ?? new Date().toISOString(),
      reproductionSteps: input.reproductionSteps ?? [],
      events: input.events.map(event => ({
        timestamp: event.timestamp ?? input.occurredAt ?? new Date().toISOString(),
        type: event.type,
        summary: event.summary,
        ...(event.data === undefined ? {} : { data: event.data })
      })).sort((a, b) => instant(a.timestamp) - instant(b.timestamp))
    };
    this.db.exec("BEGIN");
    try {
      this.db.prepare("INSERT INTO incidents VALUES(?,?,?,?,?,?,?)").run(
        record.id, record.title, record.service, record.severity, record.source, record.occurredAt,
        JSON.stringify(record.reproductionSteps)
      );
      const insertEvent = this.db.prepare("INSERT INTO events(incident_id,timestamp,type,summary,data) VALUES(?,?,?,?,?)");
      for (const event of record.events) {
        insertEvent.run(record.id, event.timestamp, event.type, event.summary, JSON.stringify(event.data ?? {}));
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return record;
  }

  search(query: string, limit = 50): IncidentRecord[] {
    const term = `%${query}%`;
    const rows = this.db.prepare(`SELECT DISTINCT i.id FROM incidents i LEFT JOIN events e ON e.incident_id=i.id
      WHERE i.title LIKE ? OR i.service LIKE ? OR i.severity LIKE ? OR i.source LIKE ?
      OR e.summary LIKE ? OR e.data LIKE ? ORDER BY instant(i.occurred_at) DESC LIMIT ?`)
      .all(term, term, term, term, term, term, limit) as unknown as Array<{ id: string }>;
    return rows.map(row => this.get(row.id)!).filter(Boolean);
  }

  get(id: string): IncidentRecord | undefined {
    const row = this.db.prepare("SELECT * FROM incidents WHERE id=?").get(id) as {
      id: string; title: string; service: string; severity: string; source: string;
      occurred_at: string; reproduction_steps: string
    } | undefined;
    if (!row) return undefined;
    const events = this.db.prepare(`SELECT timestamp,type,summary,data FROM events
      WHERE incident_id=? ORDER BY instant(timestamp),id`).all(id) as unknown as Array<{ timestamp: string; type: string; summary: string; data: string }>;
    return {
      id: row.id, title: row.title, service: row.service, severity: row.severity, source: row.source,
      occurredAt: row.occurred_at, reproductionSteps: JSON.parse(row.reproduction_steps) as string[],
      events: events.map(event => ({ ...event, data: JSON.parse(event.data) as Record<string, unknown> }))
    };
  }

  list(): IncidentRecord[] {
    const rows = this.db.prepare("SELECT id FROM incidents ORDER BY instant(occurred_at) DESC").all() as unknown as Array<{ id: string }>;
    return rows.map(row => this.get(row.id)!);
  }

  postmortem(id: string): string {
    const incident = this.get(id);
    if (!incident) throw new Error(`Unknown incident: ${id}`);
    const timeline = incident.events.map(event =>
      `- **${inline(event.timestamp)} — ${inline(event.type)}:** ${inline(event.summary)}`).join("\n");
    const reproduction = incident.reproductionSteps.length
      ? incident.reproductionSteps.map((step, index) => `${index + 1}. ${inline(step)}`).join("\n")
      : "_No reproduction steps recorded._";
    return `# Incident: ${inline(incident.title)}\n\n- **ID:** ${inline(incident.id)}\n- **Service:** ${inline(incident.service)}\n- **Severity:** ${inline(incident.severity)}\n- **Source:** ${inline(incident.source)}\n- **Occurred:** ${inline(incident.occurredAt)}\n\n## Timeline\n\n${timeline || "_No events recorded._"}\n\n## Reproduction steps\n\n${reproduction}\n\n## Impact\n\n## Root cause\n\n## Corrective actions\n`;
  }

  close(): void { this.db.close(); }
}
