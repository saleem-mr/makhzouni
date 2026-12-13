// Known OpenAI-compatible model providers. The user picks one in Settings,
// or chooses "custom" and enters their own base URL / model.

export type ProviderId = "amd" | "tokenharbor" | "tokenharbor2" | "custom";

export type ProviderPreset = {
  id: ProviderId;
  label: string;
  baseUrl: string;
  model: string;
  keyPlaceholder: string;
  note: string;
};

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "amd",
    label: "AMD GPU Cloud · DeepSeek",
    baseUrl: "https://developer.amd.com.cn/radeon/api/v1",
    model: "DeepSeek-V4.1-Flash",
    keyPlaceholder: "rc-…",
    note: "DeepSeek V4.1 Flash — يدعم الأدوات والصور.",
  },
  {
    id: "tokenharbor",
    label: "TokenHarbor · DeepSeek",
    baseUrl: "https://tokenharbor.ai/v1",
    model: "deepseek-v4.1-flash:free",
    keyPlaceholder: "thk_live_…",
    note: "DeepSeek V4.1 Flash — يدعم الأدوات والصور.",
  },
  {
    id: "tokenharbor2",
    label: "TokenHarbor (احتياطي)",
    baseUrl: "https://tokenharbor.ai/v1",
    model: "deepseek-v4.1-flash:free",
    keyPlaceholder: "thk_live_…",
    note: "نفس نماذج TokenHarbor بمفتاح احتياطي — استخدمه عند نفاد الحصة.",
  },
  {
    id: "custom",
    label: "مزوّد مخصّص (OpenAI-compatible)",
    baseUrl: "",
    model: "",
    keyPlaceholder: "sk-…",
    note: "أي مزوّد متوافق مع OpenAI.",
  },
];

export function presetById(id: string | null | undefined): ProviderPreset | undefined {
  return PROVIDER_PRESETS.find((p) => p.id === id);
}
