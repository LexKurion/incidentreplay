# IncidentReplay

Capture structured traces, deployment failures, webhook deliveries, and agent decisions into a searchable local SQLite timeline. Keep reproducible steps with each event and export a Markdown postmortem outline.

## Install

```sh
npm install
npm run build
```

Run directly after building with `node bin/incidentreplay.ts`. The default database is `.incidentreplay/incidents.sqlite`.

## Usage

```sh
incidentreplay ingest incident.json
incidentreplay search webhook --json
incidentreplay timeline webhook-001
incidentreplay postmortem webhook-001 --out postmortem.md
```

Input may be one incident object or an array. Required fields are `title`, `source`, and an `events` array; events require `type` and `summary`. Optional event timestamps are sorted chronologically when displayed. Sample input is in `fixtures/sample-incidents.json`.

## Configuration

Use `--db path/to/incidents.sqlite` to select the local SQLite file. SQLite stores event payloads as JSON; do not include credentials or unrelated sensitive data in incident records.

## Roadmap

- Trace and webhook adapters
- Attachments and redacted payload capture
- Custom postmortem templates and team collaboration
