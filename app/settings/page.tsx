"use client";

import * as React from "react";
import { KeyRound, Send, Save, Loader2, CheckCircle2, AlertTriangle, Plug, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/components/LanguageProvider";
import { AgentToolsInfo } from "@/components/AgentToolsInfo";

type ProviderId = "amd" | "tokenharbor" | "tokenharbor2" | "custom";
type Preset = { id: ProviderId; label: string; baseUrl: string; model: string; keyPlaceholder: string; note: string };
type Settings = {
  provider: ProviderId;
  presets: Preset[];
  tokenharborApiKey: string;
  tokenharborApiKeySet: boolean;
  tokenharborBaseUrl: string;
  tokenharborModel: string;
  blskyHandle: string;
  blskyAppPassword: string;
  blskyAppPasswordSet: boolean;
  blskyConfigured: boolean;
  discordWebhookUrl: string;
  discordConfigured: boolean;
  storeName: string;
  currency: string;
};

export default function SettingsPage() {
  const { t, lang } = useLanguage();
  const [s, setS] = React.useState<Settings | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{ ok: boolean; msg: string } | null>(null);
  const { push } = useToast();

  React.useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setS(d.settings));
  }, []);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setS((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function changeProvider(id: ProviderId) {
    setS((prev) => {
      if (!prev) return prev;
      const preset = prev.presets.find((p) => p.id === id);
      return {
        ...prev,
        provider: id,
        tokenharborBaseUrl: preset && id !== "custom" ? preset.baseUrl : prev.tokenharborBaseUrl,
        tokenharborModel: preset && id !== "custom" ? preset.model : prev.tokenharborModel,
      };
    });
    setTestResult(null);
  }

  const activePreset = s?.presets.find((p) => p.id === s.provider);
  const labelFor: Record<ProviderId, string> = {
    amd: t("settings.providerAmd"),
    tokenharbor: t("settings.providerTokenHarbor"),
    tokenharbor2: t("settings.providerTokenHarbor2"),
    custom: t("settings.providerCustom"),
  };
  const noteFor: Record<ProviderId, string> = {
    amd: t("settings.providerNoteAmd"),
    tokenharbor: t("settings.providerNoteTokenHarbor"),
    tokenharbor2: t("settings.providerNoteTokenHarbor2"),
    custom: t("settings.providerNoteCustom"),
  };
  const providerLabel = (id: ProviderId) => labelFor[id] ?? id;
  const providerNote = (id: ProviderId) => noteFor[id] ?? "";

  async function save() {
    if (!s) return;
    setSaving(true);
    try {
      const r = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: s.provider,
          tokenharborApiKey: s.tokenharborApiKey,
          tokenharborBaseUrl: s.tokenharborBaseUrl,
          tokenharborModel: s.tokenharborModel,
          blskyHandle: s.blskyHandle,
          blskyAppPassword: s.blskyAppPassword,
          discordWebhookUrl: s.discordWebhookUrl,
          storeName: s.storeName,
          currency: s.currency,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "save_failed");
      setS(d.settings);
      push(t("settings.saved"), "success");
    } catch (e: any) {
      push(`${t("settings.saveFailed")}: ${e?.message || String(e)}`, "error");
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await fetch("/api/settings", { method: "PUT" });
      const d = await r.json();
      setTestResult({ ok: Boolean(d.ok), msg: d.ok ? t("settings.testSuccess") : `${t("settings.testFailed")} (${d.status ?? d.error ?? "?"}).` });
    } catch (e: any) {
      setTestResult({ ok: false, msg: `${t("settings.testError")}: ${e?.message || String(e)}` });
    } finally {
      setTesting(false);
    }
  }

  if (!s) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted">
        <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
      </div>
    );
  }

  const sectionTitle = "flex items-center gap-3 text-lg font-extrabold text-ink";
  const iconBadge = "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">
            <Settings2 size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("settings.title")}</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-7 text-muted">{t("settings.subtitle")}</p>
        </div>
        <Button onClick={save} disabled={saving} className="shadow-lg shadow-primary/20">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {t("settings.saveSettings")}
        </Button>
      </header>

      <section className="card p-5 sm:p-6">
        <h2 className={sectionTitle}>
          <span className={`${iconBadge} bg-blue-50 text-blue-600`}><KeyRound size={18} /></span>
          {t("settings.modelTitle")}
        </h2>
        <p className="mb-5 mt-3 text-sm leading-7 text-muted">{t("settings.modelHelp")}</p>
        <div className="space-y-4">
          <Field label={t("settings.provider")} hint={providerNote(s.provider)}>
            <Select value={s.provider} onChange={(e) => changeProvider(e.target.value as ProviderId)}>
              {s.presets.map((p) => (
                <option key={p.id} value={p.id}>{providerLabel(p.id)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("settings.apiKey")} hint={s.tokenharborApiKeySet ? t("settings.keySaved") : t("settings.keyMissing")}>
            <Input type="password" value={s.tokenharborApiKey} onChange={(e) => set("tokenharborApiKey", e.target.value)} placeholder={activePreset?.keyPlaceholder || "sk-…"} dir="ltr" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Base URL" hint={s.provider !== "custom" ? t("settings.managedByProvider") : undefined}>
              <Input value={s.tokenharborBaseUrl} onChange={(e) => set("tokenharborBaseUrl", e.target.value)} dir="ltr" disabled={s.provider !== "custom"} className={s.provider !== "custom" ? "opacity-70" : ""} />
            </Field>
            <Field label={t("settings.modelName")} hint={s.provider !== "custom" ? t("settings.managedByProvider") : undefined}>
              <Input value={s.tokenharborModel} onChange={(e) => set("tokenharborModel", e.target.value)} dir="ltr" disabled={s.provider !== "custom"} className={s.provider !== "custom" ? "opacity-70" : ""} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3">
            <Button variant="outline" onClick={test} disabled={testing}>
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Plug size={16} />}
              {t("settings.testConnection")}
            </Button>
            {testResult ? (
              <span className={`flex items-center gap-1.5 text-sm font-bold ${testResult.ok ? "text-green-600" : "text-red-600"}`}>
                {testResult.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                {testResult.msg}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className={sectionTitle}>
          <span className={`${iconBadge} bg-sky-50 text-sky-600`}><Send size={18} /></span>
          {t("settings.publishingTitle")}
        </h2>
        <p className="mb-5 mt-3 text-sm leading-7 text-muted">{t("settings.publishingHelp")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.handle")}>
            <Input value={s.blskyHandle} onChange={(e) => set("blskyHandle", e.target.value)} placeholder="name.bsky.social" dir="ltr" />
          </Field>
          <Field label="App Password" hint={s.blskyAppPasswordSet ? t("settings.appPasswordSaved") : t("settings.appPasswordOptional")}>
            <Input type="password" value={s.blskyAppPassword} onChange={(e) => set("blskyAppPassword", e.target.value)} placeholder="xxxx-xxxx-xxxx-xxxx" dir="ltr" />
          </Field>
        </div>
        <p className="mt-4 text-xs leading-6 text-muted">
          {lang === "ar" ? "الحالة" : "Status"}:{" "}
          {s.blskyConfigured ? <span className="font-extrabold text-green-600">{t("settings.configured")}</span> : <span className="font-extrabold text-amber-600">{t("settings.notConfigured")}</span>}
          {" — "}{t("settings.publishingFallback")}
        </p>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className={`${sectionTitle} mb-5`}>
          <span className={`${iconBadge} bg-violet-50 text-violet-600`}><Settings2 size={18} /></span>
          {t("settings.storeTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.storeName")}>
            <Input value={s.storeName} onChange={(e) => set("storeName", e.target.value)} />
          </Field>
          <Field label={t("settings.currency")}>
            <Input value={s.currency} onChange={(e) => set("currency", e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className={`${sectionTitle} mb-5`}>
          <span className={`${iconBadge} bg-slate-100 text-slate-600`}><Settings2 size={18} /></span>
          {t("workspace.title")}
        </h2>
        <AgentToolsInfo />
      </section>
    </div>
  );
}
