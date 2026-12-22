import { redirect } from "next/navigation";
import { Container } from "@/components/Container";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getServer } from "@/lib/db/server";
import { isUserAdmin } from "@/lib/db/users";
import { HomeRankerError, homeRanker } from "@/lib/home-ranker";
import type { RankerState, Totals } from "@/lib/home-ranker-types";
import { HomeRankingManager } from "./HomeRankingManager";

async function load(
  serverId: number,
): Promise<{ state: RankerState; totals: Totals } | { error: string }> {
  try {
    const [state, totals] = await Promise.all([
      homeRanker.state(serverId),
      homeRanker.totals(serverId),
    ]);
    return { state, totals };
  } catch (error) {
    if (error instanceof HomeRankerError) return { error: error.message };
    throw error;
  }
}

export default async function HomeRankingSettings(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const server = await getServer({ serverId: id });
  if (!server) {
    redirect("/setup");
  }
  if (!(await isUserAdmin(server.id))) {
    redirect(`/servers/${id}/dashboard`);
  }

  const data = await load(server.id);

  return (
    <Container className="flex flex-col w-screen md:w-[calc(100vw-256px)]">
      <h1 className="text-3xl font-bold mb-2">Home Ranking</h1>
      <p className="text-muted-foreground mb-8">
        Spotlight and Trending refresh every day, the Top 10s every week. Every
        title shown is remembered, so rows don't repeat themselves.
      </p>
      {"error" in data ? (
        <Alert variant="destructive">
          <AlertTitle>Home ranking is unavailable</AlertTitle>
          <AlertDescription>
            {data.error}. Home keeps showing its current titles.
          </AlertDescription>
        </Alert>
      ) : (
        <HomeRankingManager
          serverId={server.id}
          serverUrl={server.url}
          state={data.state}
          totals={data.totals}
        />
      )}
    </Container>
  );
}
