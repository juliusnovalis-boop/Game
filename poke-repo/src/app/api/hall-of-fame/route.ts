import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { hallOfFame, trainers } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(hallOfFame).orderBy(desc(hallOfFame.createdAt)).limit(12);
  return NextResponse.json({ entries: rows });
}

// The team is read from the server-side save, so clients cannot forge arbitrary entries.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 });
  }
  const clientId = (body as { clientId?: unknown })?.clientId;
  if (typeof clientId !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(clientId)) {
    return NextResponse.json({ error: "clientId invalide" }, { status: 400 });
  }
  const rows = await db.select().from(trainers).where(eq(trainers.clientId, clientId)).limit(1);
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "Aucune sauvegarde" }, { status: 404 });
  const state = row.state as {
    badges?: string[];
    party?: Array<{ speciesId: string; level: number; nickname?: string }>;
  };
  if (!state.badges || state.badges.length < 1) return NextResponse.json({ error: "Aucun badge obtenu" }, { status: 403 });

  const existing = await db.select().from(hallOfFame).where(eq(hallOfFame.trainerName, row.name)).limit(50);
  const team = (state.party ?? []).map((c) => ({ speciesId: c.speciesId, level: c.level, nickname: c.nickname ?? null }));
  if (existing.some((e) => JSON.stringify(e.team) === JSON.stringify(team))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }
  await db.insert(hallOfFame).values({ trainerName: row.name, team, playSeconds: row.playSeconds });
  return NextResponse.json({ ok: true });
}
