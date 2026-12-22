"use client";

import { Loader, Pin, RefreshCw, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type LiveTitle,
  type Preview,
  type RankerState,
  ROW_NAMES,
  ROWS,
  type RowId,
} from "@/lib/home-ranker-types";
import {
  previewRowsAction,
  publishPreviewAction,
  removeOverrideAction,
} from "./actions";
import { PinDialog } from "./PinDialog";
import { Poster } from "./Poster";
import { TitleDialog } from "./TitleDialog";

const SLOT_LABEL: Record<string, string> = {
  popular: "Popular",
  gem: "Hidden gem",
  pin: "Pinned",
};

export function NowShowing({
  serverId,
  serverUrl,
  state,
}: {
  serverId: number;
  serverUrl: string;
  state: RankerState;
}) {
  const [open, setOpen] = useState<LiveTitle | null>(null);
  const [pinning, setPinning] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<RowId | "all" | null>(null);
  const [isPending, startTransition] = useTransition();

  const regenerate = (rows: RowId[]) => {
    setBusy(rows.length === 1 ? rows[0] : "all");
    startTransition(async () => {
      const result = await previewRowsAction(serverId, rows);
      setBusy(null);
      if (result.success) setPreview(result.data);
      else toast.error(result.message);
    });
  };

  const publish = (token: string) =>
    startTransition(async () => {
      const result = await publishPreviewAction(serverId, token);
      if (result.success) {
        toast.success("Home updated");
        setPreview(null);
      } else {
        toast.error(result.message);
      }
    });

  const removeOverride = (id: number) =>
    startTransition(async () => {
      const result = await removeOverrideAction(serverId, id);
      if (!result.success) toast.error(result.message);
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={isPending}
          onClick={() => regenerate([...ROWS])}
        >
          {busy === "all" ? (
            <Loader className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Regenerate all
        </Button>
        <Button size="sm" variant="outline" onClick={() => setPinning(true)}>
          <Pin className="mr-2 h-4 w-4" />
          Pin or block a title
        </Button>
      </div>

      {ROWS.map((row) => (
        <Card key={row}>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="text-lg">{ROW_NAMES[row]}</CardTitle>
              <CardDescription>
                {row === "top10" || row === "top10tv"
                  ? "Changes every week"
                  : "Changes every day"}
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => regenerate([row])}
            >
              {busy === row ? (
                <Loader className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Regenerate
            </Button>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-10">
              {state.live
                .filter((t) => t.row_id === row)
                .sort((a, b) => a.position - b.position)
                .map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setOpen(t)}
                    >
                      <Poster
                        serverUrl={serverUrl}
                        id={t.id}
                        tag={t.poster}
                        name={t.name}
                      />
                      <span className="mt-1 block truncate text-sm">
                        {t.position + 1}. {t.name}
                      </span>
                      {SLOT_LABEL[t.slot] ? (
                        <span className="block text-xs text-muted-foreground">
                          {SLOT_LABEL[t.slot]}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
            </ol>
          </CardContent>
        </Card>
      ))}

      {state.overrides.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pinned and blocked</CardTitle>
            <CardDescription>
              Pins take effect at the row's next refresh.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {state.overrides.map((o) => (
                <li key={o.id} className="flex items-center gap-3 py-2 text-sm">
                  <Badge variant={o.kind === "pin" ? "default" : "destructive"}>
                    {o.kind === "pin" ? "Pinned" : "Blocked"}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate">
                    {o.name}
                    <span className="text-muted-foreground">
                      {o.row_id ? `, ${ROW_NAMES[o.row_id]}` : ""}
                      {o.expires_on ? `, until ${o.expires_on}` : ""}
                    </span>
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove rule for ${o.name}`}
                    disabled={isPending}
                    onClick={() => removeOverride(o.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {open ? (
        <TitleDialog
          key={open.id}
          serverId={serverId}
          serverUrl={serverUrl}
          title={open}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {pinning ? (
        <PinDialog
          serverId={serverId}
          serverUrl={serverUrl}
          onClose={() => setPinning(false)}
        />
      ) : null}

      <Dialog
        open={preview !== null}
        onOpenChange={(value) => !value && setPreview(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription>
              Nothing has changed yet. Publishing puts exactly these titles on
              Home.
            </DialogDescription>
          </DialogHeader>
          {preview
            ? ROWS.filter((row) =>
                preview.picks.some((p) => p.row === row),
              ).map((row) => (
                <section key={row}>
                  <h3 className="mb-2 font-semibold">{ROW_NAMES[row]}</h3>
                  <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {preview.picks
                      .filter((p) => p.row === row)
                      .map((p) => (
                        <li key={p.id}>
                          <Poster
                            serverUrl={serverUrl}
                            id={p.id}
                            tag={p.poster}
                            name={p.name}
                          />
                          <span className="mt-1 block truncate text-xs">
                            {p.name}
                          </span>
                        </li>
                      ))}
                  </ol>
                </section>
              ))
            : null}
          {preview?.relaxations.length ? (
            <p className="text-sm text-muted-foreground">
              Rules loosened to fill the rows:{" "}
              {preview.relaxations
                .map((r) => `${r.title} (${r.label})`)
                .join(", ")}
            </p>
          ) : null}
          {preview?.short.length ? (
            <p className="text-sm text-destructive">
              Not enough titles for{" "}
              {preview.short.map((r) => ROW_NAMES[r]).join(", ")}, so this can't
              be published.
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>
              Discard
            </Button>
            <Button
              disabled={isPending || !preview || preview.short.length > 0}
              onClick={() => preview && publish(preview.token)}
            >
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
