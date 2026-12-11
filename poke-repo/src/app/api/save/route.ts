import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { trainers } from "@/db/schema";

export const dynamic = "force-dynamic";

const validClientId = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(v);

function validState(s: unknown): s is {
  version: 2;
  name: string;
  party: unknown[];
  box: unknown[];
  badges: string[];
  caught: string[];
  playSeconds: number;
} {
  if (!s || typeof s !== "object") return false;
  const o = s as Record<string, unknown>;
  return (
    o.version === 2 &&
    typeof o.name === "string" &&
    Array.isArray(o.party) &&
    o.party.length >= 1 &&
    o.party.length <= 6 &&
    Array.isArray(o.box) &&
    o.box.length <= 500 &&
    Array.isArray(o.badges) &&
    Array.isArray(o.caught) &&
    typeof o.playSeconds === "number"
  );
}

export async function GET(req: Request) {
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!validClientId(clientId)) return NextResponse.json({ error: "clientId invalide" }, { status: 400 });
  const rows = await db.select().from(trainers).where(eq(trainers.clientId, clientId)).limit(1);
  if (rows.length === 0) return NextResponse.json({ state: null });
  return NextResponse.json({ state: rows[0].state, updatedAt: rows[0].updatedAt });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 });
  }
  const { clientId, state } = (body ?? {}) as { clientId?: unknown; state?: unknown };
  if (!validClientId(clientId)) return NextResponse.json({ error: "clientId invalide" }, { status: 400 });
  if (!validState(state)) return NextResponse.json({ error: "état de jeu invalide" }, { status: 400 });

  const values = {
    clientId,
    name: state.name.slice(0, 24) || "Alex",
    badges: state.badges.length,
    caught: state.caught.length,
    playSeconds: Math.max(0, Math.floor(state.playSeconds)),
    state,
    updatedAt: new Date(),
  };
  await db
    .insert(trainers)
    .values(values)
    .onConflictDoUpdate({
      target: trainers.clientId,
      set: {
        name: values.name,
        badges: values.badges,
        caught: values.caught,
        playSeconds: values.playSeconds,
        state: values.state,
        updatedAt: values.updatedAt,
      },
    });
  return NextResponse.json({ ok: true });
}
