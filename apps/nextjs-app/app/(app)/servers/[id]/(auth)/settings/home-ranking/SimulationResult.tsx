import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Simulation } from "@/lib/home-ranker-types";

const TIMES = ["once", "twice", "3 times", "4 times", "5 or more"];

export function SimulationResult({ result }: { result: Simulation }) {
  const facts = [
    {
      label: "Different titles",
      value: `${result.unique} of ${result.eligible} eligible`,
    },
    { label: "Most returns to Trending", value: String(result.trendingMax) },
    { label: "Rules loosened", value: String(result.relaxed) },
    { label: "Rows that came up short", value: String(result.short) },
    ...TIMES.map((label, i) => ({
      label: `Shown ${label}`,
      value: String(result.repeats[i] ?? 0),
    })),
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="secondary">Simulated</Badge>
        {result.from} to {result.to}, with today's library and popularity
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-muted-foreground">{f.label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Most shown</TableHead>
            <TableHead className="text-right">Days</TableHead>
            <TableHead className="text-right">Appearances</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.top.slice(0, 10).map((t, i) => (
            <TableRow key={`${t.name}-${i}`}>
              <TableCell>{t.name}</TableCell>
              <TableCell className="text-right tabular-nums">
                {t.days}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {t.appearances}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
