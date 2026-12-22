"use client";

import { Pause, Play } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { FormattedDate } from "@/components/FormattedDate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type RankerState,
  ROW_NAMES,
  type Totals,
} from "@/lib/home-ranker-types";
import { pauseAction } from "./actions";
import { HistoryPanel } from "./HistoryPanel";
import { NowShowing } from "./NowShowing";
import { StatusPanel } from "./StatusPanel";
import { TuningPanel } from "./TuningPanel";

export function HomeRankingManager({
  serverId,
  serverUrl,
  state,
  totals,
}: {
  serverId: number;
  serverUrl: string;
  state: RankerState;
  totals: Totals;
}) {
  const [isPending, startTransition] = useTransition();
  // The newest run per row decides whether something needs attention.
  const failing = Object.keys(ROW_NAMES).flatMap((row) => {
    const last = state.runs.find((r) => r.row_id === row);
    return last?.status === "failed" ? [last] : [];
  });
  const lastRun = state.runs.find((r) => r.status === "ok");

  const togglePause = () =>
    startTransition(async () => {
      const result = await pauseAction(serverId, !state.paused);
      if (result.success) {
        toast.success(state.paused ? "Refreshing again" : "Home is frozen");
      } else {
        toast.error(result.message);
      }
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        {state.paused ? (
          <Badge variant="secondary">Paused, rows are frozen</Badge>
        ) : failing.length ? (
          <Badge variant="destructive">Last refresh failed</Badge>
        ) : (
          <Badge>Running</Badge>
        )}
        <span className="text-sm text-muted-foreground">
          Next refresh at {String(state.settings.refreshHour).padStart(2, "0")}
          :00 Bucharest time
          {lastRun ? (
            <>
              , last one{" "}
              <FormattedDate date={lastRun.created_at} format="datetimeShort" />
            </>
          ) : null}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          disabled={isPending}
          onClick={togglePause}
        >
          {state.paused ? (
            <Play className="mr-2 h-4 w-4" />
          ) : (
            <Pause className="mr-2 h-4 w-4" />
          )}
          {state.paused ? "Resume" : "Pause"}
        </Button>
      </div>
      {failing.length ? (
        <p className="text-sm text-destructive">{failing[0].error}</p>
      ) : null}

      <Tabs defaultValue="now">
        <TabsList className="mb-4">
          <TabsTrigger value="now">Now showing</TabsTrigger>
          <TabsTrigger value="tuning">Tuning</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="status">Status</TabsTrigger>
        </TabsList>
        <TabsContent value="now">
          <NowShowing serverId={serverId} serverUrl={serverUrl} state={state} />
        </TabsContent>
        <TabsContent value="tuning">
          <TuningPanel
            key={JSON.stringify(state.settings)}
            serverId={serverId}
            saved={state.settings}
            defaults={state.defaults}
          />
        </TabsContent>
        <TabsContent value="history">
          <HistoryPanel serverId={serverId} totals={totals} />
        </TabsContent>
        <TabsContent value="status">
          <StatusPanel state={state} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
