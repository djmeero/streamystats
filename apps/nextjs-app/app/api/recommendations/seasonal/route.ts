import type { NextRequest } from "next/server";
import { authenticateMediaBrowserForServer } from "@/lib/api-auth";
import { getSeasonalRecommendationsForUser } from "@/lib/db/seasonal-recommendations-core";
import {
  hasServerIdentifier,
  parseServerIdentifier,
  resolveServer,
} from "@/lib/db/server-resolver";

type ResponseFormat = "full" | "ids";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

function isValidFormat(value: string): value is ResponseFormat {
  return value === "full" || value === "ids";
}

function parseIntParam({
  value,
  fallback,
  min,
  max,
}: {
  value: string | null;
  fallback: number;
  min: number;
  max: number;
}) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const serverIdentifier = parseServerIdentifier(searchParams);
  if (!hasServerIdentifier(serverIdentifier)) {
    return jsonResponse(
      {
        error:
          "Server identifier required. Use one of: serverId, serverName, serverUrl, or jellyfinServerId",
      },
      400,
    );
  }

  const format = searchParams.get("format") ?? "full";
  if (!isValidFormat(format)) {
    return jsonResponse(
      { error: "Invalid 'format'. Must be full or ids." },
      400,
    );
  }

  const limit = parseIntParam({
    value: searchParams.get("limit"),
    fallback: 20,
    min: 1,
    max: 100,
  });
  const offset = parseIntParam({
    value: searchParams.get("offset"),
    fallback: 0,
    min: 0,
    max: 1000,
  });
  const targetUserId = searchParams.get("targetUserId");

  const server = await resolveServer(serverIdentifier);
  if (!server) {
    return jsonResponse({ error: "Server not found" }, 404);
  }

  const session = await authenticateMediaBrowserForServer({ request, server });
  if (!session) {
    return jsonResponse(
      {
        error: "Unauthorized",
        message:
          'Valid Jellyfin token required. Use Authorization: MediaBrowser Token="..." header.',
      },
      401,
    );
  }

  const user =
    session.isAdmin && targetUserId
      ? { id: targetUserId, name: null }
      : { id: session.id, name: session.name };

  const result = await getSeasonalRecommendationsForUser({
    serverId: server.id,
    userId: user.id,
    limit,
    offset,
    // Admins see every library, like on the dashboard; everyone else is
    // limited to the libraries their Jellyfin account can access.
    viewerUserId: session.isAdmin ? undefined : session.id,
  });

  // Off-season (or nothing matched): data is null so clients can hide the row.
  if (!result) {
    return jsonResponse(
      format === "ids"
        ? { data: null }
        : {
            server: { id: server.id, name: server.name },
            user,
            params: { limit, offset, format, targetUserId },
            data: null,
          },
    );
  }

  const holiday = {
    id: result.holiday.id,
    name: result.holiday.name,
    description: result.holiday.description,
    icon: result.holiday.icon,
  };

  if (format === "ids") {
    return jsonResponse({
      data: { holiday, items: result.items.map((r) => r.item.id) },
    });
  }

  return jsonResponse({
    server: { id: server.id, name: server.name },
    user,
    params: { limit, offset, format, targetUserId },
    data: { holiday, items: result.items },
  });
}
