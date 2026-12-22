"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type LiveTitle,
  type RankerTitle,
  ROW_NAMES,
  type Why,
} from "@/lib/home-ranker-types";
import {
  overrideAction,
  type Result,
  suggestAction,
  swapAction,
} from "./actions";
import { Poster } from "./Poster";

const PARTS: { key: keyof Why; label: string }[] = [
  { key: "rating", label: "Rating" },
  { key: "popularity", label: "Popularity" },
  { key: "added", label: "Recently added" },
  { key: "release", label: "Release freshness" },
  { key: "diversity", label: "Variety" },
];

function WhyList({ why }: { why: Why }) {
  return (
    <dl className="space-y-1 text-sm">
      {PARTS.map(({ key, label }) => (
        <div key={key} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">{why[key].toFixed(1)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4">
        <dt className="text-muted-foreground">Viewers here, recently</dt>
        <dd className="tabular-nums">{why.viewers}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted-foreground">Held back for being shown</dt>
        <dd className="tabular-nums">
          {Math.round(
            (1 - (1 - why.recentPenalty) * (1 - why.cumulativePenalty)) * 100,
          )}
          %
        </dd>
      </div>
    </dl>
  );
}

export function TitleDialog({
  serverId,
  serverUrl,
  title,
  onClose,
}: {
  serverId: number;
  serverUrl: string;
  title: LiveTitle;
  onClose: () => void;
}) {
  const [options, setOptions] = useState<RankerTitle[] | null>(null);
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<Result<unknown>>, message: string) =>
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        toast.success(message);
        onClose();
      } else {
        toast.error(result.message);
      }
    });

  const findOptions = () =>
    startTransition(async () => {
      const result = await suggestAction(serverId, title.id);
      if (result.success) setOptions(result.data);
      else toast.error(result.message);
    });

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title.name}</DialogTitle>
          <DialogDescription>
            {ROW_NAMES[title.row_id]}, place {title.position + 1}, on Home since{" "}
            {title.from_day}
          </DialogDescription>
        </DialogHeader>
        {title.why ? (
          <WhyList why={title.why} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Chosen before the automatic ranking started.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={isPending} onClick={findOptions}>
            Swap
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(
                () =>
                  overrideAction(serverId, {
                    kind: "pin",
                    itemId: title.id,
                    row: title.row_id,
                    days: null,
                  }),
                `${title.name} stays in ${ROW_NAMES[title.row_id]}`,
              )
            }
          >
            Pin here
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={isPending}
            onClick={() =>
              run(
                () =>
                  overrideAction(serverId, {
                    kind: "block",
                    itemId: title.id,
                    row: null,
                    days: null,
                  }),
                `${title.name} replaced and blocked`,
              )
            }
          >
            Block
          </Button>
        </div>
        {options ? (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Replace with</h3>
            {options.length ? (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {options.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      disabled={isPending}
                      className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() =>
                        run(
                          () => swapAction(serverId, title.id, o.id),
                          `${o.name} is on Home`,
                        )
                      }
                    >
                      <Poster
                        serverUrl={serverUrl}
                        id={o.id}
                        tag={o.poster}
                        name={o.name}
                      />
                      <span className="mt-1 block truncate text-xs">
                        {o.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No title fits this place right now.
              </p>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
