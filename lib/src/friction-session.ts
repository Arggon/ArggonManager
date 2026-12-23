import { AsyncLocalStorage } from "node:async_hooks";

/** The friction session context a surface sets around its request handling. */
export type FrictionContext = {
  /** Session key (native session id, MCP connection, or `process:<pid>`). */
  session: string;
  /** Arggon version the surface reports; `"unknown"` when unset. */
  version: string;
};

const storage = new AsyncLocalStorage<FrictionContext>();

/** Run `fn` with `ctx` as the current friction context. */
export function runFrictionContext<T>(ctx: FrictionContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/** The current friction context, defaulting to one process-scoped session. */
export function currentFrictionContext(): FrictionContext {
  return storage.getStore() ?? { session: `process:${process.pid}`, version: "unknown" };
}
