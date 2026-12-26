<p align="center">
  <img src="https://raw.githubusercontent.com/LexKurion/.github/main/assets/icons/incidentreplay.svg" width="76" height="76" alt="IncidentReplay icon" />
</p>

<h1 align="center">IncidentReplay</h1>

<p align="center">Local SQLite incident timeline, chronological replay & Markdown postmortem generator.</p>

<p align="center">
  <a href="https://github.com/LexKurion/incidentreplay/actions/workflows/ci.yml"><img src="https://github.com/LexKurion/incidentreplay/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://www.npmjs.com/package/@lexkurion/incidentreplay"><img src="https://img.shields.io/npm/v/@lexkurion/incidentreplay?style=flat-square&color=0ea5e9" alt="npm" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D22.18-1d4ed8?style=flat-square&logo=node.js&logoColor=white" alt="Node >=22.18" />
  <img src="https://img.shields.io/badge/Dependencies-0%20runtime-0f172a?style=flat-square" alt="Zero Dependencies" />
  <a href="https://github.com/sponsors/lexkurion"><img src="https://img.shields.io/badge/Sponsor-LexKurion-ea4aaa?style=flat-square&logo=githubsponsors&logoColor=white" alt="Sponsor LexKurion" /></a>
</p>

---


### Run instantly with `npx`

```bash
npx -y @lexkurion/incidentreplay --help
```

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

---

## Part of the LexKurion Open-Source Suite

Built by **[LexKurion Technology](https://lexkurion.com)** — zero-dependency, MIT-licensed production infrastructure.

- Browse all 12 tools: **[github.com/LexKurion](https://github.com/LexKurion)** · **[lexkurion.com/open-source.html](https://lexkurion.com/open-source.html)**
- Back ongoing maintenance: **[GitHub Sponsors](https://github.com/sponsors/lexkurion)**
