import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { resolveSettings } from "@/server/config";

export function getModel() {
  const s = resolveSettings();
  const provider = createOpenAICompatible({
    name: "tokenharbor",
    baseURL: s.tokenharborBaseUrl,
    apiKey: s.tokenharborApiKey || "",
  });
  return provider(s.tokenharborModel);
}

export function getModelMeta() {
  const s = resolveSettings();
  return { baseURL: s.tokenharborBaseUrl, modelId: s.tokenharborModel, hasKey: Boolean(s.tokenharborApiKey) };
}

// Backwards-compatible named export used by scripts (resolved at import time from .env).
export const MODEL_ID = process.env.TOKENHARBOR_MODEL || "deepseek-v4.1-flash:free";
export const model = getModel();
