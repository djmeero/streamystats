"use client";

import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type RankerTitle,
  ROW_NAMES,
  ROWS,
  type RowId,
} from "@/lib/home-ranker-types";
import { overrideAction, searchAction } from "./actions";
import { Poster } from "./Poster";

const DURATIONS = [
  { value: "7", label: "For a week" },
  { value: "30", label: "For a month" },
  { value: "none", label: "Until removed" },
];

const fits = (row: RowId, t: RankerTitle) =>
  row === "top10"
    ? t.type === "movie"
    : row === "top10tv"
      ? t.type === "tv"
      : true;

export function PinDialog({
  serverId,
  serverUrl,
  onClose,
}: {
  serverId: number;
  serverUrl: string;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<RankerTitle[] | null>(null);
  const [duration, setDuration] = useState("7");
  const [isPending, startTransition] = useTransition();

  const search = (event: FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    startTransition(async () => {
      const result = await searchAction(serverId, query);
      if (result.success) setFound(result.data);
      else toast.error(result.message);
    });
  };

  const save = (t: RankerTitle, row: RowId | null) =>
    startTransition(async () => {
      const result = await overrideAction(serverId, {
        kind: row ? "pin" : "block",
        itemId: t.id,
        row,
        days: duration === "none" ? null : Number(duration),
      });
      if (result.success) {
        toast.success(
          row ? `${t.name} pinned to ${ROW_NAMES[row]}` : `${t.name} blocked`,
        );
        onClose();
      } else {
        toast.error(result.message);
      }
    });

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pin or block a title</DialogTitle>
          <DialogDescription>
            A pinned title joins its row at the next refresh. A blocked one
            leaves Home at once.
          </DialogDescription>
        </DialogHeader>
        <form className="flex gap-2" onSubmit={search}>
          <Input
            autoFocus
            aria-label="Title"
            placeholder="Search the library"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={isPending}>
            Search
          </Button>
        </form>
        <Select value={duration} onValueChange={setDuration}>
          <SelectTrigger aria-label="How long">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DURATIONS.map((d) => (
              <SelectItem key={d.value} value={d.value}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {found && !found.length ? (
          <p className="text-sm text-muted-foreground">Nothing found.</p>
        ) : null}
        <ul className="space-y-3">
          {found?.map((t) => (
            <li key={t.id} className="flex gap-3">
              <div className="w-14 shrink-0">
                <Poster
                  serverUrl={serverUrl}
                  id={t.id}
                  tag={t.poster}
                  name={t.name}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {t.name} {t.year ? `(${t.year})` : ""}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {ROWS.filter((row) => fits(row, t)).map((row) => (
                    <Button
                      key={row}
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => save(t, row)}
                    >
                      {ROW_NAMES[row]}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => save(t, null)}
                  >
                    Block
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
