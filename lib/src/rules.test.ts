import { describe, expect, it } from "vitest";
import { RefusalError, assertUpdateRules, isRefusalError } from "@arggondev/lib";

/**
 * The typed refusals (plan-friction-machine-producer-023 T1): every rule in
 * `assertUpdateRules` throws a `RefusalError` carrying its kebab-case class,
 * and every message is the exact string the rule produced before the type
 * existed. The messages are pinned byte-identically on purpose — the producer
 * keys the refusal class off the error type while the refusal text an agent or
 * a human already sees must not move by one byte.
 */

type RuleCase = {
  name: string;
  caller: "human" | "agent";
  intent: Parameters<typeof assertUpdateRules>[0];
  refusalClass: string;
  message: string;
};

const CASES: RuleCase[] = [
  {
    name: "agent --force",
    caller: "agent",
    intent: {
      id: "task-x",
      type: "task",
      currentStatus: "in_progress",
      currentAssignee: "alice",
      requestedAssignee: "bob",
      force: true,
    },
    refusalClass: "agent-force",
    message:
      "agents must not steal a claim; --force is a human-only escape hatch (ArggonManager/docs/agents.md)",
  },
  {
    name: "agent --steal",
    caller: "agent",
    intent: {
      id: "task-x",
      type: "task",
      currentStatus: "in_progress",
      currentAssignee: "alice",
      requestedAssignee: "bob",
      steal: true,
    },
    refusalClass: "agent-steal",
    message:
      "agents must not steal a claim; --steal is a human-only supervised escape hatch (ArggonManager/docs/agents.md)",
  },
  {
    name: "todo -> done",
    caller: "human",
    intent: { id: "task-x", type: "task", currentStatus: "todo", requestedStatus: "done" },
    refusalClass: "transition-todo-to-done",
    message:
      "cannot transition status todo -> done: claim the item first (arggon start task-x), then flip after merge — allowed from todo: in_progress, cancelled",
  },
  {
    name: "todo -> blocked",
    caller: "human",
    intent: { id: "task-x", type: "task", currentStatus: "todo", requestedStatus: "blocked" },
    refusalClass: "transition-todo-to-blocked",
    message:
      "cannot transition status todo -> blocked: claim the item first (arggon start task-x), then block — allowed from todo: in_progress, cancelled",
  },
  {
    name: "blocked -> done",
    caller: "human",
    intent: { id: "task-x", type: "task", currentStatus: "blocked", requestedStatus: "done" },
    refusalClass: "transition-blocked-to-done",
    message:
      "cannot transition status blocked -> done: move to in_progress first, then flip after merge — allowed from blocked: in_progress, cancelled",
  },
  {
    name: "blocked -> todo",
    caller: "human",
    intent: { id: "task-x", type: "task", currentStatus: "blocked", requestedStatus: "todo" },
    refusalClass: "transition-blocked-to-todo",
    message:
      "cannot transition status blocked -> todo: move to in_progress first, then unclaim — allowed from blocked: in_progress, cancelled",
  },
  {
    name: "done -> in_progress (parameterized template class)",
    caller: "human",
    intent: { id: "task-x", type: "task", currentStatus: "done", requestedStatus: "in_progress" },
    refusalClass: "transition-done-to-in_progress",
    message:
      "cannot transition status done -> in_progress: reopen to todo first (human-only for agents), then proceed — allowed from done: todo",
  },
  {
    name: "agent reopens a done item",
    caller: "agent",
    intent: { id: "task-x", type: "task", currentStatus: "done", requestedStatus: "todo" },
    refusalClass: "reopen-done",
    message:
      "agents must not reopen done items (ArggonManager/docs/agents.md); ask a human to reopen 'task-x'",
  },
  {
    name: "agent reopens a cancelled item",
    caller: "agent",
    intent: { id: "task-x", type: "task", currentStatus: "cancelled", requestedStatus: "todo" },
    refusalClass: "reopen-cancelled",
    message:
      "agents must not reopen cancelled items (ArggonManager/docs/agents.md); ask a human to reopen 'task-x'",
  },
  {
    name: "claim conflict",
    caller: "human",
    intent: {
      id: "task-x",
      type: "task",
      currentStatus: "in_progress",
      currentAssignee: "alice",
      requestedAssignee: "bob",
    },
    refusalClass: "claim-conflict",
    message:
      "claim conflict: 'task-x' is claimed by 'alice' (status in_progress). Unclaim first (`arggon update task-x --status todo`), coordinate, or pass --force.",
  },
];

describe("typed refusals", () => {
  for (const rule of CASES) {
    it(`${rule.refusalClass}: throws the typed error with the exact pre-type message`, () => {
      let thrown: unknown;
      try {
        assertUpdateRules(rule.intent, rule.caller);
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(RefusalError);
      expect(isRefusalError(thrown)).toBe(true);
      expect((thrown as RefusalError).refusalClass).toBe(rule.refusalClass);
      // Byte-identical to the string the rule produced before RefusalError
      // existed: same bytes, no rewording, no added prefix.
      expect((thrown as Error).message).toBe(rule.message);
    });
  }
});
