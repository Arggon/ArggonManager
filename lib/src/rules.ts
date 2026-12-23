import type { ItemType } from "./ids.js";
import { canTransition, isClaimed, TRANSITIONS, type Status } from "./status.js";

/**
 * Playbook rules (ArggonManager/docs/agents.md) that must hold no matter how a caller
 * reaches the kernel. Both the CLI and the MCP server funnel updates through
 * assertUpdateRules, so agent restrictions are encoded exactly once.
 */
export type CallerKind = "human" | "agent";

export type UpdateIntent = {
  id: string;
  type: ItemType;
  currentStatus: Status;
  /** Current assignee (claim-steal guard); null when unassigned. */
  currentAssignee?: string | null;
  requestedStatus?: Status;
  requestedAssignee?: string;
  /** Request to steal an existing claim (CLI --force). */
  force?: boolean;
  /** Request a supervised takeover of the current claim (CLI --steal; human-only). */
  steal?: boolean;
};

/**
 * Validate one update against the transition table and the playbook rules.
 * Human callers keep the full CLI semantics (--force steal, --steal takeover,
 * manual reopen); agent callers (the MCP layer) can do neither.
 */
function transitionRemedy(from: Status, to: Status, id: string): string {
  if (from === "todo" && to === "done") {
    return `claim the item first (arggon start ${id}), then flip after merge`;
  }
  if (from === "todo" && to === "blocked") {
    return `claim the item first (arggon start ${id}), then block`;
  }
  if (from === "blocked" && to === "done") {
    return "move to in_progress first, then flip after merge";
  }
  if (from === "blocked" && to === "todo") {
    return "move to in_progress first, then unclaim";
  }
  if (from === "done" || from === "cancelled") {
    return "reopen to todo first (human-only for agents), then proceed";
  }
  return "move through an allowed state first";
}

export class RefusalError extends Error {
  readonly refusalClass: string;
  constructor(refusalClass: string, message: string) {
    super(message);
    this.name = "RefusalError";
    this.refusalClass = refusalClass;
  }
}

export function isRefusalError(err: unknown): err is RefusalError {
  return err instanceof RefusalError;
}

export function assertUpdateRules(intent: UpdateIntent, caller: CallerKind): void {
  if (caller === "agent" && intent.force) {
    throw new RefusalError(
      "agent-force",
      "agents must not steal a claim; --force is a human-only escape hatch (ArggonManager/docs/agents.md)",
    );
  }

  if (caller === "agent" && intent.steal) {
    throw new RefusalError(
      "agent-steal",
      "agents must not steal a claim; --steal is a human-only supervised escape hatch (ArggonManager/docs/agents.md)",
    );
  }

  if (
    intent.requestedStatus !== undefined &&
    intent.requestedStatus !== intent.currentStatus &&
    !canTransition(intent.currentStatus, intent.requestedStatus)
  ) {
    const allowed = TRANSITIONS[intent.currentStatus];
    throw new RefusalError(
      `transition-${intent.currentStatus}-to-${intent.requestedStatus}`,
      `cannot transition status ${intent.currentStatus} -> ${intent.requestedStatus}: ${transitionRemedy(intent.currentStatus, intent.requestedStatus, intent.id)} — allowed from ${intent.currentStatus}: ${allowed.join(", ")}`,
    );
  }

  if (
    caller === "agent" &&
    intent.requestedStatus === "todo" &&
    (intent.currentStatus === "done" || intent.currentStatus === "cancelled")
  ) {
    throw new RefusalError(
      intent.currentStatus === "done" ? "reopen-done" : "reopen-cancelled",
      `agents must not reopen ${intent.currentStatus} items (ArggonManager/docs/agents.md); ask a human to reopen '${intent.id}'`,
    );
  }

  // Claim steal guard: refuse reassignment unless --force or the supervised
  // human-only --steal takeover (docs/claim.md).
  if (
    isClaimed(intent.type, intent.currentStatus, intent.currentAssignee) &&
    intent.requestedAssignee !== undefined &&
    intent.requestedAssignee !== intent.currentAssignee &&
    !intent.force &&
    !intent.steal
  ) {
    throw new RefusalError(
      "claim-conflict",
      `claim conflict: '${intent.id}' is claimed by '${intent.currentAssignee}' (status in_progress). ` +
        `Unclaim first (\`arggon update ${intent.id} --status todo\`), coordinate, or pass --force.`,
    );
  }
}
