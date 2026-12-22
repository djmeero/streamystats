import { FormattedDate } from "@/components/FormattedDate";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type RankerState, ROW_NAMES } from "@/lib/home-ranker-types";

const TRIGGERS: Record<string, string> = {
  scheduled: "Automatic",
  manual: "By hand",
  seed: "First start",
};

export function StatusPanel({ state }: { state: RankerState }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Recent refreshes</CardTitle>
        <CardDescription>
          TMDB and Trakt lists:{" "}
          {state.feeds ? (
            <>
              fetched{" "}
              <FormattedDate
                date={state.feeds.fetchedAt}
                format="datetimeShort"
              />
              {state.feeds.failed.length
                ? `, unavailable: ${state.feeds.failed.join(", ")}`
                : ", all available"}
            </>
          ) : (
            "not fetched yet"
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Row</TableHead>
              <TableHead>For</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.runs.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">
                  <FormattedDate date={r.created_at} format="datetimeShort" />
                </TableCell>
                <TableCell>{ROW_NAMES[r.row_id]}</TableCell>
                <TableCell className="whitespace-nowrap">{r.period}</TableCell>
                <TableCell>{TRIGGERS[r.trigger] ?? r.trigger}</TableCell>
                <TableCell>
                  {r.status === "failed" ? (
                    <>
                      <Badge variant="destructive">Failed</Badge>{" "}
                      <span className="text-sm">{r.error}</span>
                    </>
                  ) : r.relaxations.length ? (
                    `Done, rules loosened for ${r.relaxations
                      .map((x) => `${x.title} (${x.label})`)
                      .join(", ")}`
                  ) : (
                    "Done"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
