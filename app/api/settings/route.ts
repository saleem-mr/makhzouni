import { NextResponse } from "next/server";
import { z } from "zod";
import { maskedSettings, resolveSettings } from "@/server/config";
import { setSetting } from "@/server/db/queries";
import { presetById } from "@/server/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ settings: maskedSettings() });
}

const SettingsBody = z.object({
  provider: z.enum(["amd", "tokenharbor", "tokenharbor2", "custom"]).optional(),
  tokenharborApiKey: z.string().optional(),
  tokenharborBaseUrl: z.string().optional(),
  tokenharborModel: z.string().optional(),
  blskyHandle: z.string().optional(),
  blskyAppPassword: z.string().optional(),
  discordWebhookUrl: z.string().optional(),
  storeName: z.string().optional(),
  currency: z.string().optional(),
});

// Where the active provider's API key is persisted.
const KEY_SLOT: Record<string, string> = {
  amd: "amdApiKey",
  tokenharbor: "tokenharborApiKey",
  tokenharbor2: "tokenharborApiKey2",
  custom: "customApiKey",
};

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = SettingsBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
  }
  const data = parsed.data as Record<string, string | undefined>;

  // 1) Provider switch first (so the key goes into the right slot).
  if (data.provider) {
    setSetting("provider", data.provider);
    const preset = presetById(data.provider);
    if (preset && data.provider !== "custom") {
      // Presets own base/model — clear any stale override so the preset applies.
      setSetting("tokenharborBaseUrl", null);
      setSetting("tokenharborModel", null);
    }
  }

  const activeProvider = data.provider ?? resolveSettings().provider;

  // 2) API key → active provider's slot.
  if (data.tokenharborApiKey !== undefined && !data.tokenharborApiKey.startsWith("••••")) {
    const slot = KEY_SLOT[activeProvider] ?? "amdApiKey";
    setSetting(slot, data.tokenharborApiKey.trim());
    // keep the legacy single slot in sync for the active provider
    setSetting("tokenharborApiKey", data.tokenharborApiKey.trim());
  }

  // 3) Custom provider: explicit base URL / model overrides.
  if (data.tokenharborBaseUrl !== undefined && (data.provider === "custom" || activeProvider === "custom")) {
    setSetting("tokenharborBaseUrl", data.tokenharborBaseUrl.trim());
  }
  if (data.tokenharborModel !== undefined && (data.provider === "custom" || activeProvider === "custom")) {
    setSetting("tokenharborModel", data.tokenharborModel.trim());
  }

  // 4) Non-secret fields.
  for (const key of ["blskyHandle", "discordWebhookUrl", "storeName", "currency"] as const) {
    const v = data[key];
    if (v !== undefined) setSetting(key, v.trim());
  }
  if (data.blskyAppPassword !== undefined && !data.blskyAppPassword.startsWith("••••")) {
    setSetting("blskyAppPassword", data.blskyAppPassword.trim());
  }

  return NextResponse.json({ ok: true, settings: maskedSettings() });
}

// Quick "test connection" to the active model provider.
export async function PUT() {
  const s = resolveSettings();
  if (!s.tokenharborApiKey) {
    return NextResponse.json({ ok: false, error: "no_key" }, { status: 400 });
  }
  try {
    const res = await fetch(`${s.tokenharborBaseUrl.replace(/\/$/, "")}/models`, {
      headers: { Authorization: `Bearer ${s.tokenharborApiKey}` },
    });
    return NextResponse.json({ ok: res.ok, status: res.status, provider: s.provider, model: s.tokenharborModel });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? String(e) }, { status: 502 });
  }
}
