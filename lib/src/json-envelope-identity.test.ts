import { describe, expect, it } from "vitest";
import { JSON_SCHEMA_VERSION, failEnvelope, successEnvelope } from "./json.js";

describe("json envelope identity fields", () => {
  it("successEnvelope keeps its identity fields when payload tries to overwrite them", () => {
    const envelope = successEnvelope(
      "list",
      {
        ok: false,
        schemaVersion: 999,
        conventionVersion: 42,
        command: "EVIL",
        item: { id: "kept" },
      },
      3,
    );

    expect(envelope).toEqual({
      ok: true,
      schemaVersion: JSON_SCHEMA_VERSION,
      conventionVersion: 3,
      command: "list",
      item: { id: "kept" },
    });
  });

  it("failEnvelope keeps its identity fields when payload tries to overwrite them", () => {
    const envelope = failEnvelope({
      command: "list",
      conventionVersion: 3,
      message: "boom",
      payload: {
        ok: true,
        schemaVersion: 999,
        conventionVersion: 42,
        command: "EVIL",
        item: { id: "kept" },
      },
    });

    expect(envelope).toEqual({
      ok: false,
      schemaVersion: JSON_SCHEMA_VERSION,
      conventionVersion: 3,
      command: "list",
      item: { id: "kept" },
      error: { message: "boom" },
    });
  });
});
