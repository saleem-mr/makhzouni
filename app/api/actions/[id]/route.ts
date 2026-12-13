import { NextResponse } from "next/server";
import { z } from "zod";
import { getAction, setActionStatus } from "@/server/db/queries";
import { db } from "@/server/db/client";
import { actions } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { audit } from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ imagePath: z.string().min(1) });

// Update the preview image of a PENDING sourcing action (before approval).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = getAction(id);
  if (!a) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (a.status !== "pending") return NextResponse.json({ error: "not_pending" }, { status: 409 });

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  let payload: any = {};
  try {
    payload = a.payloadJson ? JSON.parse(a.payloadJson) : {};
  } catch {}
  payload.imagePath = parsed.data.imagePath;

  db.update(actions)
    .set({ mediaPath: parsed.data.imagePath, payloadJson: JSON.stringify(payload) })
    .where(eq(actions.id, id))
    .run();

  audit(id, "image_changed", { imagePath: parsed.data.imagePath });
  return NextResponse.json({ ok: true });
}