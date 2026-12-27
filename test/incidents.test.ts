import test from "node:test";
import assert from "node:assert/strict";
import { IncidentReplayStore, type IncidentInput } from "../src/index.ts";

const sample: IncidentInput = {
  id: "webhook-001", title: "Webhook delivery timed out", service: "billing", severity: "high",
  source: "webhook_delivery", occurredAt: "2026-12-23T10:00:00Z",
  reproductionSteps: ["Send the captured event", "Observe timeout after retry"],
  events: [
    { timestamp: "2026-12-23T10:00:02Z", type: "retry", summary: "Second delivery attempt timed out" },
    { timestamp: "2026-12-23T10:00:00Z", type: "delivery", summary: "Webhook returned 504" }
  ]
};

test("ingests searchable incidents, sorts timelines, and renders postmortems", () => {
  const store = new IncidentReplayStore(":memory:");
  try {
    store.ingest(sample);
    assert.equal(store.search("504").length, 1);
    assert.equal(store.get("webhook-001")?.events[0]?.type, "delivery");
    const markdown = store.postmortem("webhook-001");
    assert.match(markdown, /Webhook delivery timed out/);
    assert.match(markdown, /1\. Send the captured event/);
  } finally {
    store.close();
  }
});

test("rolls back an incident with a duplicate id", () => {
  const store = new IncidentReplayStore(":memory:");
  try {
    store.ingest(sample);
    assert.throws(() => store.ingest(sample));
    assert.equal(store.list().length, 1);
  } finally {
    store.close();
  }
});

test("orders timestamps with offsets by instant and keeps recorded text inline", () => {
  const store = new IncidentReplayStore(":memory:");
  try {
    const at = (id: string, time: string) => store.ingest({
      id, title: "t", source: "trace", occurredAt: time,
      events: [{ timestamp: "2026-12-23T11:00:00+02:00", type: "a", summary: "first\n## Fake <img>" },
        { timestamp: "2026-12-23T10:00:00Z", type: "b", summary: "second" }]
    });
    const record = at("early", "2026-12-23T11:00:00+02:00");
    at("late", "2026-12-23T10:00:00Z");
    assert.deepEqual(record.events.map(event => event.type), ["a", "b"]);
    assert.deepEqual(store.get("early")?.events.map(event => event.type), ["a", "b"]);
    assert.deepEqual(store.list().map(incident => incident.id), ["late", "early"]);
    assert.deepEqual(store.search("second").map(incident => incident.id), ["late", "early"]);
    assert.match(store.postmortem("early"), /first ## Fake &lt;img>/);
  } finally {
    store.close();
  }
});
