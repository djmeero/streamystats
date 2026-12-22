import "server-only";
import { z } from "zod/v4";
import {
  historySchema,
  previewSchema,
  type RowId,
  type Settings,
  simulationSchema,
  stateSchema,
  titleSchema,
  totalsSchema,
} from "./home-ranker-types";

/**
 * Client for the home-ranker service, which owns what Home's four promoted
 * watchlists show. It is reachable only from inside the Docker network, so
 * the browser always goes through the admin server actions.
 */
const BASE = process.env.HOME_RANKER_URL;
const KEY = process.env.HOME_RANKER_KEY;

export class HomeRankerError extends Error {}

async function call<T>({
  serverId,
  path,
  schema,
  body,
}: {
  serverId: number;
  path: string;
  schema: z.ZodType<T>;
  body?: unknown;
}): Promise<T> {
  if (!BASE || !KEY) {
    throw new HomeRankerError("Home ranking is not set up on this install");
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        "x-ranker-key": KEY,
        "x-server-id": String(serverId),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new HomeRankerError("The ranking service is not responding");
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const problem = z.object({ error: z.string() }).safeParse(json);
    throw new HomeRankerError(
      problem.success ? problem.data.error : `Ranking service: ${res.status}`,
    );
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    console.error("home-ranker: unexpected answer", path, parsed.error.message);
    throw new HomeRankerError("Unexpected answer from the ranking service");
  }
  return parsed.data;
}

const done = z.unknown();

export const homeRanker = {
  state: (serverId: number) =>
    call({ serverId, path: "/state", schema: stateSchema }),
  totals: (serverId: number) =>
    call({ serverId, path: "/totals", schema: totalsSchema }),
  suggest: (serverId: number, itemId: string) =>
    call({
      serverId,
      path: `/suggest?itemId=${encodeURIComponent(itemId)}`,
      schema: z.array(titleSchema),
    }),
  search: (serverId: number, q: string) =>
    call({
      serverId,
      path: `/search?q=${encodeURIComponent(q)}`,
      schema: z.array(titleSchema),
    }),
  history: (
    serverId: number,
    params: { q: string; row: RowId | null; offset: number },
  ) =>
    call({
      serverId,
      path: `/history?${new URLSearchParams({
        q: params.q,
        row: params.row ?? "",
        offset: String(params.offset),
      })}`,
      schema: historySchema,
    }),
  preview: (serverId: number, rows: RowId[]) =>
    call({ serverId, path: "/preview", schema: previewSchema, body: { rows } }),
  publish: (serverId: number, token: string) =>
    call({ serverId, path: "/publish", schema: done, body: { token } }),
  swap: (serverId: number, itemId: string, withId: string | null) =>
    call({
      serverId,
      path: "/swap",
      schema: z.object({ name: z.string() }),
      body: { itemId, withId },
    }),
  override: (
    serverId: number,
    body: {
      kind: "pin" | "block";
      itemId: string;
      row: RowId | null;
      days: number | null;
    },
  ) => call({ serverId, path: "/override", schema: done, body }),
  removeOverride: (serverId: number, id: number) =>
    call({ serverId, path: "/override/remove", schema: done, body: { id } }),
  saveSettings: (serverId: number, settings: Settings) =>
    call({ serverId, path: "/settings", schema: done, body: { settings } }),
  pause: (serverId: number, paused: boolean) =>
    call({ serverId, path: "/pause", schema: done, body: { paused } }),
  simulate: (serverId: number, params: { days: number; settings: Settings }) =>
    call({
      serverId,
      path: "/simulate",
      schema: simulationSchema,
      body: params,
    }),
};
