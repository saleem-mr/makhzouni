import { getSetting, getAllSettings } from "./db/queries";
import { PROVIDER_PRESETS, presetById, type ProviderId } from "./providers";

export type ResolvedSettings = {
  provider: ProviderId;
  tokenharborApiKey: string;
  tokenharborBaseUrl: string;
  tokenharborModel: string;
  blskyHandle: string;
  blskyAppPassword: string;
  blskyPds: string;
  discordWebhookUrl: string;
  storeName: string;
  currency: string;
};

function dbGet(key: string): string | undefined {
  try {
    const v = getSetting(key);
    return v == null || v === "" ? undefined : v;
  } catch {
    return undefined;
  }
}

function resolveProvider(): ProviderId {
  const p = dbGet("provider") as ProviderId | undefined;
  if (p === "amd" || p === "tokenharbor" || p === "tokenharbor2" || p === "custom") return p;
  return "tokenharbor"; // default: TokenHarbor (AMD is the spare)
}

// Per-provider API key storage so switching providers keeps each key.
function keyFor(provider: ProviderId): string | undefined {
  const env = process.env;
  if (provider === "amd") {
    return dbGet("amdApiKey") ?? env.AMD_API_KEY ?? "";
  }
  if (provider === "tokenharbor") {
    return dbGet("tokenharborApiKey") ?? env.TOKENHARBOR_API_KEY ?? "";
  }
  if (provider === "tokenharbor2") {
    return dbGet("tokenharborApiKey2") ?? env.TOKENHARBOR_API_KEY_2 ?? "";
  }
  return dbGet("customApiKey") ?? env.TOKENHARBOR_API_KEY ?? "";
}

// Precedence: active preset (for base/model) → DB override → env → default.
export function resolveSettings(): ResolvedSettings {
  const env = process.env;
  const provider = resolveProvider();
  const preset = presetById(provider);

  const baseUrl =
    dbGet("tokenharborBaseUrl") ??
    (preset && preset.baseUrl ? preset.baseUrl : undefined) ??
    env.TOKENHARBOR_BASE_URL ??
    "https://tokenharbor.ai/v1";
  const model =
    dbGet("tokenharborModel") ??
    (preset && preset.model ? preset.model : undefined) ??
    env.TOKENHARBOR_MODEL ??
    "deepseek-v4.1-flash:free";

  return {
    provider,
    tokenharborApiKey: keyFor(provider) ?? "",
    tokenharborBaseUrl: baseUrl,
    tokenharborModel: model,
    blskyHandle: dbGet("blskyHandle") ?? env.BLSKY_HANDLE ?? "",
    blskyAppPassword: dbGet("blskyAppPassword") ?? env.BLSKY_APP_PASSWORD ?? "",
    blskyPds: dbGet("blskyPds") ?? env.BLSKY_PDS ?? "https://bsky.social",
    discordWebhookUrl: dbGet("discordWebhookUrl") ?? env.DISCORD_WEBHOOK_URL ?? "",
    storeName: dbGet("storeName") ?? env.STORE_NAME ?? "متجري",
    currency: dbGet("currency") ?? env.CURRENCY ?? "د.أ",
  };
}

// Masked view for the settings UI — never return full secrets.
export function maskedSettings() {
  const s = resolveSettings();
  const mask = (v: string) => (v ? "••••••••" + v.slice(-4) : "");
  return {
    provider: s.provider,
    presets: PROVIDER_PRESETS,
    tokenharborApiKey: mask(s.tokenharborApiKey),
    tokenharborApiKeySet: Boolean(s.tokenharborApiKey),
    tokenharborBaseUrl: s.tokenharborBaseUrl,
    tokenharborModel: s.tokenharborModel,
    blskyHandle: s.blskyHandle,
    blskyAppPassword: mask(s.blskyAppPassword),
    blskyAppPasswordSet: Boolean(s.blskyAppPassword),
    blskyConfigured: Boolean(s.blskyHandle && s.blskyAppPassword),
    discordWebhookUrl: s.discordWebhookUrl ? mask(s.discordWebhookUrl) : "",
    discordConfigured: Boolean(s.discordWebhookUrl),
    storeName: s.storeName,
    currency: s.currency,
  };
}

export { getAllSettings };
