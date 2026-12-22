"use client";

import { type FormEvent, useState, useTransition } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type History,
  ROW_NAMES,
  ROWS,
  rowSchema,
  type Totals,
} from "@/lib/home-ranker-types";
import { historyAction } from "./actions";

const SOURCES: Record<string, string> = {
  auto: "Automatic",
  pin: "Pinned",
  swap: "Swapped",
  fill: "Filled a gap",
  seed: "Before ranking",
};

export function HistoryPanel({
  serverId,
  totals,
}: {
  serverId: number;
  totals: Totals;
}) {
  const [query, setQuery] = useState("");
  const [row, setRow] = useState("all");
  const [result, setResult] = useState<History | null>(null);
  const [isPending, startTransition] = useTransition();

  const load = (offset: number) =>
    startTransition(async () => {
      const parsed = rowSchema.safeParse(row);
      const answer = await historyAction(serverId, {
        q: query.trim(),
        row: parsed.success ? parsed.data : null,
        offset,
      });
      if (!answer.success) {
        toast.error(answer.message);
        return;
      }
      setResult((old) => ({
        more: answer.data.more,
        items: offset
          ? [...(old?.items ?? []), ...answer.data.items]
          : answer.data.items,
      }));
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    load(0);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">What was shown, and when</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="flex flex-wrap gap-2" onSubmit={submit}>
            <Input
              aria-label="Title"
              className="w-56"
              placeholder="Any title"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select value={row} onValueChange={setRow}>
              <SelectTrigger aria-label="Row" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All rows</SelectItem>
                {ROWS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROW_NAMES[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" disabled={isPending}>
              Show
            </Button>
          </form>
          {result ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Row</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>How</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.name}</TableCell>
                    <TableCell>{ROW_NAMES[e.row_id]}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {e.from_day}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {e.to_day ?? "Showing now"}
                    </TableCell>
                    <TableCell>{SOURCES[e.source] ?? e.source}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
          {result && !result.items.length ? (
            <p className="text-sm text-muted-foreground">Nothing found.</p>
          ) : null}
          {result?.more ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => load(result.items.length)}
            >
              Show more
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Most shown</CardTitle>
          <CardDescription>
            Lifetime totals. These are never reset.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead className="text-right">Appearances</TableHead>
                <TableHead className="text-right">In Spotlight</TableHead>
                <TableHead className="text-right">Last 90 days</TableHead>
                <TableHead>Last shown</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {totals.map((t) => (
                <TableRow key={t.title_key}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t.featured_days}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t.appearances}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t.spotlight_appearances}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t.appearances_90}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {t.showing ? "Showing now" : t.last_shown}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
