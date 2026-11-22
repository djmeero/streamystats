"use server";

import "server-only";

import {
  getSeasonalRecommendationsForUser,
  type SeasonalRecommendationResult,
} from "./seasonal-recommendations-core";
import { getMe } from "./users";

export type {
  SeasonalRecommendationItem,
  SeasonalRecommendationResult,
} from "./seasonal-recommendations-core";

/**
 * Get seasonal recommendations based on the current active holiday/season.
 * Uses keyword matching in name/overview and genre matching.
 */
export async function getSeasonalRecommendations({
  serverId,
  limit = 15,
  offset = 0,
  viewerUserId,
}: {
  serverId: string | number;
  limit?: number;
  offset?: number;
  viewerUserId?: string;
}): Promise<SeasonalRecommendationResult | null> {
  const serverIdNum = Number(serverId);

  // Get user outside the cached function
  const currentUser = await getMe();
  const userId = currentUser?.serverId === serverIdNum ? currentUser.id : null;

  return getSeasonalRecommendationsForUser({
    serverId: serverIdNum,
    userId,
    limit,
    offset,
    viewerUserId,
  });
}
