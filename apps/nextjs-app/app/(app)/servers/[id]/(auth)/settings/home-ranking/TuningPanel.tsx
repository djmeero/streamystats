"use client";

import { Loader } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ROW_NAMES,
  ROWS,
  type RowId,
  type Settings,
  type Simulation,
} from "@/lib/home-ranker-types";
import { saveSettingsAction, simulateAction } from "./actions";
import { SimulationResult } from "./SimulationResult";

const WEIGHTS = [
  { key: "rating", label: "Rating" },
  { key: "popularity", label: "Popularity" },
  { key: "added", label: "Recently added" },
  { key: "release", label: "Release freshness" },
  { key: "diversity", label: "Variety" },
] as const;

interface Field {
  label: string;
  hint?: string;
  /** Shown and typed as a percentage, stored as a fraction. */
  percent?: boolean;
  step?: number;
  get: (s: Settings) => number;
  set: (s: Settings, v: number) => Settings;
}

const GROUPS: { title: string; description: string; fields: Field[] }[] = [
  {
    title: "Schedule",
    description: "When rows refresh and how fast Trending turns over.",
    fields: [
      {
        label: "Refresh hour",
        hint: "Bucharest time",
        get: (s) => s.refreshHour,
        set: (s, v) => ({ ...s, refreshHour: v }),
      },
      {
        label: "Weekly refresh day",
        hint: "0 = Sunday, 1 = Monday",
        get: (s) => s.weeklyDay,
        set: (s, v) => ({ ...s, weeklyDay: v }),
      },
      {
        label: "Longest stay in Trending",
        hint: "days",
        get: (s) => s.trendingMaxStay,
        set: (s, v) => ({ ...s, trendingMaxStay: v }),
      },
      {
        label: "New Trending titles per day",
        hint: "at least",
        get: (s) => s.trendingMinChange,
        set: (s, v) => ({ ...s, trendingMinChange: v }),
      },
    ],
  },
  {
    title: "Popularity",
    description:
      "How much your own viewers count next to TMDB and Trakt. Few viewers always count for little.",
    fields: [
      {
        label: "Largest share for your viewers",
        percent: true,
        get: (s) => s.popularity.cap,
        set: (s, v) => ({ ...s, popularity: { ...s.popularity, cap: v } }),
      },
      {
        label: "Viewers needed for half of that",
        get: (s) => s.popularity.slope,
        set: (s, v) => ({ ...s, popularity: { ...s.popularity, slope: v } }),
      },
    ],
  },
  {
    title: "Exposure",
    description: "How strongly titles that were shown a lot are held back.",
    fields: [
      {
        label: "Lifetime penalty, at most",
        percent: true,
        get: (s) => s.penalty.cumulativeMax,
        set: (s, v) => ({ ...s, penalty: { ...s.penalty, cumulativeMax: v } }),
      },
      {
        label: "Penalty halves every",
        hint: "days",
        get: (s) => s.penalty.halfLife,
        set: (s, v) => ({ ...s, penalty: { ...s.penalty, halfLife: v } }),
      },
      {
        label: "Penalty right after leaving",
        percent: true,
        get: (s) => s.penalty.recentMax,
        set: (s, v) => ({ ...s, penalty: { ...s.penalty, recentMax: v } }),
      },
      {
        label: "Wait before another row",
        hint: "days",
        get: (s) => s.crossRowCooldown,
        set: (s, v) => ({ ...s, crossRowCooldown: v }),
      },
      {
        label: "Cooldown growth per return",
        hint: "0 = always the same",
        step: 0.5,
        get: (s) => s.cooldownGrowth,
        set: (s, v) => ({ ...s, cooldownGrowth: v }),
      },
    ],
  },
  {
    title: "Variety",
    description: "Limits inside each Top 10, and the Spotlight mix.",
    fields: [
      {
        label: "Titles per genre",
        get: (s) => s.limits.perGenre,
        set: (s, v) => ({ ...s, limits: { ...s.limits, perGenre: v } }),
      },
      {
        label: "Titles per studio",
        get: (s) => s.limits.perStudio,
        set: (s, v) => ({ ...s, limits: { ...s.limits, perStudio: v } }),
      },
      {
        label: "Older titles, at least",
        get: (s) => s.limits.minClassics,
        set: (s, v) => ({ ...s, limits: { ...s.limits, minClassics: v } }),
      },
      {
        label: "Spotlight popular picks",
        get: (s) => s.spotlight.popular,
        set: (s, v) => ({
          ...s,
          sizes: { ...s.sizes, spotlight: v + s.spotlight.gems },
          spotlight: { ...s.spotlight, popular: v },
        }),
      },
      {
        label: "Spotlight hidden gems",
        get: (s) => s.spotlight.gems,
        set: (s, v) => ({
          ...s,
          sizes: { ...s.sizes, spotlight: v + s.spotlight.popular },
          spotlight: { ...s.spotlight, gems: v },
        }),
      },
    ],
  },
];

function NumberField({
  id,
  value,
  percent,
  step,
  label,
  onChange,
}: {
  id: string;
  value: number;
  percent?: boolean;
  step?: number;
  label?: string;
  onChange: (v: number) => void;
}) {
  const shown = percent ? Math.round(value * 100) : value;
  const [text, setText] = useState(String(shown));
  // Follow changes made elsewhere, such as "Restore defaults".
  const [last, setLast] = useState(shown);
  if (shown !== last) {
    setLast(shown);
    if (Number(text) !== shown) setText(String(shown));
  }
  return (
    <Input
      id={id}
      aria-label={label}
      type="number"
      min={0}
      step={step ?? 1}
      className="w-24 tabular-nums"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v)) onChange(percent ? v / 100 : v);
      }}
      onBlur={() => setText(String(shown))}
    />
  );
}

export function TuningPanel({
  serverId,
  saved,
  defaults,
}: {
  serverId: number;
  saved: Settings;
  defaults: Settings;
}) {
  const [draft, setDraft] = useState(saved);
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [running, setRunning] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);

  const setWeight = (
    row: RowId,
    key: (typeof WEIGHTS)[number]["key"],
    v: number,
  ) =>
    setDraft((d) => ({
      ...d,
      weights: { ...d.weights, [row]: { ...d.weights[row], [key]: v } },
    }));

  const save = () =>
    startTransition(async () => {
      const result = await saveSettingsAction(serverId, draft);
      if (result.success) toast.success("Saved, used from the next refresh");
      else toast.error(result.message);
    });

  const simulate = (days: number) => {
    setRunning(days);
    startTransition(async () => {
      const result = await simulateAction(serverId, days, draft);
      setRunning(null);
      if (result.success) setSimulation(result.data);
      else toast.error(result.message);
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Scoring and cooldowns</CardTitle>
          <CardDescription>
            What counts most in each row. Cooldown is the days a title waits
            before returning to the same row.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Row</TableHead>
                {WEIGHTS.map((w) => (
                  <TableHead key={w.key}>{w.label}</TableHead>
                ))}
                <TableHead>Cooldown</TableHead>
                <TableHead>Lowest rating</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map((row) => (
                <TableRow key={row}>
                  <TableCell className="whitespace-nowrap font-medium">
                    {ROW_NAMES[row]}
                  </TableCell>
                  {WEIGHTS.map((w) => (
                    <TableCell key={w.key}>
                      <NumberField
                        id={`${row}-${w.key}`}
                        label={`${ROW_NAMES[row]}: ${w.label}`}
                        value={draft.weights[row][w.key]}
                        onChange={(v) => setWeight(row, w.key, v)}
                      />
                    </TableCell>
                  ))}
                  <TableCell>
                    <NumberField
                      id={`${row}-cooldown`}
                      label={`${ROW_NAMES[row]}: cooldown in days`}
                      value={draft.cooldown[row]}
                      onChange={(v) =>
                        setDraft((d) => ({
                          ...d,
                          cooldown: { ...d.cooldown, [row]: v },
                        }))
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <NumberField
                      id={`${row}-floor`}
                      label={`${ROW_NAMES[row]}: lowest rating`}
                      step={0.1}
                      value={draft.ratingFloor[row]}
                      onChange={(v) =>
                        setDraft((d) => ({
                          ...d,
                          ratingFloor: { ...d.ratingFloor, [row]: v },
                        }))
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {GROUPS.map((group) => (
          <Card key={group.title}>
            <CardHeader>
              <CardTitle className="text-lg">{group.title}</CardTitle>
              <CardDescription>{group.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {group.fields.map((f) => {
                const id = `${group.title}-${f.label}`.replace(/\W+/g, "-");
                return (
                  <div
                    key={f.label}
                    className="flex items-center justify-between gap-4"
                  >
                    <Label htmlFor={id}>
                      {f.label}
                      {f.hint || f.percent ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          ({f.percent ? "%" : f.hint})
                        </span>
                      ) : null}
                    </Label>
                    <NumberField
                      id={id}
                      percent={f.percent}
                      step={f.step}
                      value={f.get(draft)}
                      onChange={(v) => setDraft((d) => f.set(d, v))}
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button disabled={!changed || isPending} onClick={save}>
          Save
        </Button>
        <Button
          variant="outline"
          disabled={!changed || isPending}
          onClick={() => setDraft(saved)}
        >
          Undo changes
        </Button>
        <Button
          variant="ghost"
          disabled={isPending}
          onClick={() => setDraft(defaults)}
        >
          Restore defaults
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Try it first</CardTitle>
          <CardDescription>
            Plays the coming days with the values above, saved or not. A
            simulation never touches Home or its history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[30, 60, 90].map((days) => (
              <Button
                key={days}
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => simulate(days)}
              >
                {running === days ? (
                  <Loader className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                {days} days
              </Button>
            ))}
          </div>
          {simulation ? <SimulationResult result={simulation} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
