import { z } from "zod/v4";

export const ROWS = ["spotlight", "trending", "top10", "top10tv"] as const;
export const rowSchema = z.enum(ROWS);
export type RowId = z.infer<typeof rowSchema>;

export const ROW_NAMES: Record<RowId, string> = {
  spotlight: "Spotlight",
  trending: "Trending",
  top10: "Top 10 Movies",
  top10tv: "Top 10 TV Shows",
};

const typeSchema = z.enum(["movie", "tv"]);
const whySchema = z.object({
  rating: z.number(),
  popularity: z.number(),
  ours: z.number(),
  viewers: z.number(),
  world: z.number(),
  added: z.number(),
  release: z.number(),
  diversity: z.number(),
  recentPenalty: z.number(),
  cumulativePenalty: z.number(),
  total: z.number(),
});
export type Why = z.infer<typeof whySchema>;

export const titleSchema = z.object({
  id: z.string(),
  name: z.string(),
  year: z.number().nullable(),
  type: typeSchema,
  rating: z.number().optional(),
  poster: z.string().nullable(),
});
export type RankerTitle = z.infer<typeof titleSchema>;

const perRow = <T extends z.ZodType>(s: T) =>
  z.object({ spotlight: s, top10: s, trending: s, top10tv: s });
const windowSchema = z.object({ days: z.number(), halfLife: z.number() });

export const settingsSchema = z.object({
  sizes: perRow(z.number()),
  weights: perRow(
    z.object({
      rating: z.number(),
      popularity: z.number(),
      added: z.number(),
      release: z.number(),
      diversity: z.number(),
    }),
  ),
  cooldown: perRow(z.number()),
  crossRowCooldown: z.number(),
  cooldownGrowth: z.number(),
  cooldownMaxFactor: z.number(),
  minMovieMinutes: z.number(),
  trendingMaxStay: z.number(),
  trendingMinChange: z.number(),
  weeklyDay: z.number(),
  refreshHour: z.number(),
  popularity: z.object({
    cap: z.number(),
    slope: z.number(),
    growthMinViewers: z.number(),
  }),
  window: z.object({ slow: windowSchema, fast: windowSchema }),
  ratingFloor: perRow(z.number()),
  spotlight: z.object({
    popular: z.number(),
    gems: z.number(),
    minPerType: z.number(),
    bench: z.number(),
    gemMinRating: z.number(),
    gemMinVotes: z.number(),
    gemMaxViewers: z.number(),
  }),
  limits: z.object({
    perGenre: z.number(),
    perStudio: z.number(),
    perFranchise: z.number(),
    minClassics: z.number(),
    classicYears: z.number(),
  }),
  penalty: z.object({
    recentMax: z.number(),
    recentDays: z.number(),
    cumulativeMax: z.number(),
    cumulativeScale: z.number(),
    halfLife: z.number(),
  }),
});
export type Settings = z.infer<typeof settingsSchema>;

const relaxationSchema = z.object({
  row: rowSchema,
  label: z.string(),
  title: z.string(),
});

export const stateSchema = z.object({
  paused: z.boolean(),
  today: z.string(),
  settings: settingsSchema,
  defaults: settingsSchema,
  live: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      media_type: typeSchema,
      row_id: rowSchema,
      position: z.number(),
      slot: z.string(),
      source: z.string(),
      why: whySchema.nullable(),
      from_day: z.string(),
      poster: z.string().nullable(),
    }),
  ),
  overrides: z.array(
    z.object({
      id: z.number(),
      kind: z.enum(["pin", "block"]),
      row_id: rowSchema.nullable(),
      item_id: z.string(),
      name: z.string(),
      expires_on: z.string().nullable(),
    }),
  ),
  runs: z.array(
    z.object({
      id: z.number(),
      row_id: rowSchema,
      period: z.string(),
      trigger: z.string(),
      status: z.enum(["ok", "failed"]),
      relaxations: z.array(relaxationSchema),
      error: z.string().nullable(),
      created_at: z.string(),
    }),
  ),
  feeds: z
    .object({ fetchedAt: z.string(), failed: z.array(z.string()) })
    .nullable(),
});
export type RankerState = z.infer<typeof stateSchema>;
export type LiveTitle = RankerState["live"][number];

export const previewSchema = z.object({
  token: z.string(),
  picks: z.array(
    titleSchema.extend({ row: rowSchema, slot: z.string(), why: whySchema }),
  ),
  relaxations: z.array(relaxationSchema),
  short: z.array(rowSchema),
});
export type Preview = z.infer<typeof previewSchema>;

export const historySchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      row_id: rowSchema,
      position: z.number(),
      source: z.string(),
      from_day: z.string(),
      to_day: z.string().nullable(),
    }),
  ),
  more: z.boolean(),
});
export type History = z.infer<typeof historySchema>;

export const totalsSchema = z.array(
  z.object({
    title_key: z.string(),
    name: z.string(),
    media_type: typeSchema,
    appearances: z.number(),
    spotlight_appearances: z.number(),
    featured_days: z.number(),
    appearances_30: z.number(),
    appearances_90: z.number(),
    first_shown: z.string(),
    last_shown: z.string(),
    showing: z.boolean(),
  }),
);
export type Totals = z.infer<typeof totalsSchema>;

export const simulationSchema = z.object({
  simulated: z.literal(true),
  days: z.number(),
  from: z.string(),
  to: z.string(),
  unique: z.number(),
  eligible: z.number(),
  repeats: z.array(z.number()),
  trendingMax: z.number(),
  relaxed: z.number(),
  short: z.number(),
  top: z.array(
    z.object({
      name: z.string(),
      days: z.number(),
      appearances: z.number(),
    }),
  ),
});
export type Simulation = z.infer<typeof simulationSchema>;
