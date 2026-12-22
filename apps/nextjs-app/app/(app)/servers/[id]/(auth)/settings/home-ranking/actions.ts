"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { isUserAdmin } from "@/lib/db/users";
import { HomeRankerError, homeRanker } from "@/lib/home-ranker";
import {
  type History,
  type Preview,
  type RankerTitle,
  type RowId,
  rowSchema,
  type Settings,
  type Simulation,
  settingsSchema,
} from "@/lib/home-ranker-types";

export type Result<T> =
  | { success: true; data: T }
  | { success: false; message: string };

const serverIdSchema = z.number().int().positive();
const itemIdSchema = z.string().regex(/^[0-9a-f]{32}$/i);

/** Every action: admin of this server only, errors as plain messages. */
async function admin<T>(
  serverId: number,
  fn: (id: number) => Promise<T>,
  changes = false,
): Promise<Result<T>> {
  try {
    const id = serverIdSchema.parse(serverId);
    if (!(await isUserAdmin(id))) {
      return { success: false, message: "Admin privileges required" };
    }
    const data = await fn(id);
    if (changes) revalidatePath(`/servers/${id}/settings/home-ranking`);
    return { success: true, data };
  } catch (error) {
    if (error instanceof HomeRankerError) {
      return { success: false, message: error.message };
    }
    if (error instanceof z.ZodError) {
      return { success: false, message: "Invalid input" };
    }
    console.error("Home ranking action failed:", error);
    return { success: false, message: "Something went wrong" };
  }
}

export async function previewRowsAction(
  serverId: number,
  rows: RowId[],
): Promise<Result<Preview>> {
  return admin(serverId, (id) =>
    homeRanker.preview(id, z.array(rowSchema).min(1).parse(rows)),
  );
}

export async function publishPreviewAction(
  serverId: number,
  token: string,
): Promise<Result<unknown>> {
  return admin(
    serverId,
    (id) => homeRanker.publish(id, z.uuid().parse(token)),
    true,
  );
}

export async function suggestAction(
  serverId: number,
  itemId: string,
): Promise<Result<RankerTitle[]>> {
  return admin(serverId, (id) =>
    homeRanker.suggest(id, itemIdSchema.parse(itemId)),
  );
}

export async function searchAction(
  serverId: number,
  query: string,
): Promise<Result<RankerTitle[]>> {
  return admin(serverId, (id) =>
    homeRanker.search(id, z.string().trim().min(1).max(80).parse(query)),
  );
}

export async function swapAction(
  serverId: number,
  itemId: string,
  withId: string,
): Promise<Result<{ name: string }>> {
  return admin(
    serverId,
    (id) =>
      homeRanker.swap(
        id,
        itemIdSchema.parse(itemId),
        itemIdSchema.parse(withId),
      ),
    true,
  );
}

const overrideSchema = z.object({
  kind: z.enum(["pin", "block"]),
  itemId: itemIdSchema,
  row: rowSchema.nullable(),
  days: z.number().int().min(1).max(365).nullable(),
});

export async function overrideAction(
  serverId: number,
  override: z.infer<typeof overrideSchema>,
): Promise<Result<unknown>> {
  return admin(
    serverId,
    (id) => homeRanker.override(id, overrideSchema.parse(override)),
    true,
  );
}

export async function removeOverrideAction(
  serverId: number,
  overrideId: number,
): Promise<Result<unknown>> {
  return admin(
    serverId,
    (id) =>
      homeRanker.removeOverride(
        id,
        z.number().int().positive().parse(overrideId),
      ),
    true,
  );
}

export async function saveSettingsAction(
  serverId: number,
  settings: Settings,
): Promise<Result<unknown>> {
  return admin(
    serverId,
    (id) => homeRanker.saveSettings(id, settingsSchema.parse(settings)),
    true,
  );
}

export async function pauseAction(
  serverId: number,
  paused: boolean,
): Promise<Result<unknown>> {
  return admin(
    serverId,
    (id) => homeRanker.pause(id, z.boolean().parse(paused)),
    true,
  );
}

export async function simulateAction(
  serverId: number,
  days: number,
  settings: Settings,
): Promise<Result<Simulation>> {
  return admin(serverId, (id) =>
    homeRanker.simulate(id, {
      days: z.union([z.literal(30), z.literal(60), z.literal(90)]).parse(days),
      settings: settingsSchema.parse(settings),
    }),
  );
}

const historyQuerySchema = z.object({
  q: z.string().max(80),
  row: rowSchema.nullable(),
  offset: z.number().int().min(0),
});

export async function historyAction(
  serverId: number,
  query: z.infer<typeof historyQuerySchema>,
): Promise<Result<History>> {
  return admin(serverId, (id) =>
    homeRanker.history(id, historyQuerySchema.parse(query)),
  );
}
