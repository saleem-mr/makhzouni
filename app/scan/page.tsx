"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, CameraOff, ScanLine, Loader2, Package, Minus, Plus, Tag, Boxes, History } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/components/LanguageProvider";
import { categoryLabel } from "@/lib/i18n";
import { jod, num } from "@/lib/format";
import { cn } from "@/lib/utils";

type Product = {
  id: string;
  barcode: string | null;
  name: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  mediaAssetPath: string | null;
  daysStagnant: number;
};

type Movement = { id: string; type: string; qty: number; source: string; createdAt: string; note: string | null };

export default function ScanPage() {
  const { t, lang } = useLanguage();
  const { push } = useToast();

  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const loopRef = React.useRef<any>(null);
  const lastCode = React.useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const [cameraOn, setCameraOn] = React.useState(false);
  const [cameraError, setCameraError] = React.useState(false);
  const [manual, setManual] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [product, setProduct] = React.useState<Product | null>(null);
  const [movements, setMovements] = React.useState<Movement[]>([]);
  const [notFound, setNotFound] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [adjustQty, setAdjustQty] = React.useState("10");

  const lookup = React.useCallback(
    async (code: string) => {
      const c = code.trim();
      if (!c) return;
      setLoading(true);
      setNotFound(false);
      try {
        const r = await fetch(`/api/scan/${encodeURIComponent(c)}`, { cache: "no-store" });
        if (r.status === 404) {
          setProduct(null);
          setMovements([]);
          setNotFound(true);
          return;
        }
        const d = await r.json();
        setProduct(d.product);
        setMovements(d.movements || []);
        setAdjustQty(String(d.product.stockQty));
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const onDetected = React.useCallback(
    (code: string) => {
      const now = Date.now();
      if (lastCode.current.code === code && now - lastCode.current.at < 2500) return;
      lastCode.current = { code, at: now };
      lookup(code);
    },
    [lookup],
  );

  async function startCamera() {
    setCameraError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      startDetection();
    } catch {
      setCameraError(true);
      setCameraOn(false);
    }
  }

  function stopCamera() {
    loopRef.current?.stop?.();
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  async function startDetection() {
    const video = videoRef.current;
    if (!video) return;
    const anyWin = window as any;
    if ("BarcodeDetector" in anyWin) {
      try {
        const detector = new anyWin.BarcodeDetector();
        const tick = async () => {
          if (!streamRef.current) return;
          try {
            const codes = await detector.detect(video);
            if (codes?.length) onDetected(codes[0].rawValue);
          } catch {}
          loopRef.current = requestAnimationFrame(tick);
        };
        loopRef.current = requestAnimationFrame(tick);
        return;
      } catch {
        /* fall through to ZXing */
      }
    }
    // ZXing fallback
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromVideoElement(video, (result) => {
        if (result) onDetected(result.getText());
      });
      loopRef.current = controls;
    } catch {
      setCameraError(true);
    }
  }

  React.useEffect(() => () => stopCamera(), []);

  async function sell(qty: number) {
    if (!product || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: product.barcode, qty }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      setProduct(d.product);
      push(t("scan.soldToast", { qty: num(d.product.stockQty, lang) }), "success");
      await lookup(product.barcode!);
    } catch (e: any) {
      push(`${t("common.errorPrefix")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function receive(qty: number) {
    if (!product || busy || qty <= 0) return;
    setBusy(true);
    try {
      const r = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: product.barcode, type: "receive", qty }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      push(t("scan.receivedToast", { qty: num(d.product.stockQty, lang) }), "success");
      await lookup(product.barcode!);
    } catch (e: any) {
      push(`${t("common.errorPrefix")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(false);
    }
  }

  async function adjust() {
    if (!product || busy) return;
    const q = Number(adjustQty);
    if (!Number.isInteger(q) || q < 0) return;
    setBusy(true);
    try {
      const r = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: product.barcode, type: "adjust", qty: q }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      push(t("scan.adjustedToast", { qty: num(d.product.stockQty, lang) }), "success");
      await lookup(product.barcode!);
    } catch (e: any) {
      push(`${t("common.errorPrefix")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">
            <ScanLine size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("scan.title")}</h1>
          <p className="mt-1.5 text-sm text-muted">{t("scan.subtitle")}</p>
        </div>
        <Link href="/labels" className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3.5 py-2 text-sm font-bold text-muted shadow-sm transition hover:text-ink">
          <Tag size={15} /> {t("scan.labels")}
        </Link>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Camera */}
        <section className="card overflow-hidden">
          <div className="relative aspect-[4/3] w-full bg-slate-950">
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            {!cameraOn ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
                <ScanLine size={40} />
                <p className="max-w-[16rem] text-center text-xs leading-5 text-slate-400">{t("scan.cameraHint")}</p>
              </div>
            ) : null}
            <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/60 shadow-[0_0_0_9999px_rgba(2,6,23,0.25)]" />
          </div>
          <div className="p-3">
            {cameraOn ? (
              <Button onClick={stopCamera} variant="outline" className="w-full">
                <CameraOff size={16} /> {t("scan.stopCamera")}
              </Button>
            ) : (
              <Button onClick={startCamera} className="w-full">
                <Camera size={16} /> {t("scan.startCamera")}
              </Button>
            )}
            {cameraError ? <p className="mt-2 text-xs font-semibold text-amber-600">{t("scan.cameraError")}</p> : null}
          </div>
        </section>

        {/* Manual + result */}
        <section className="space-y-4">
          <div className="card p-4">
            <div className="mb-2 text-sm font-extrabold text-ink">{t("scan.manualTitle")}</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookup(manual);
                setManual("");
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder={t("scan.manualPlaceholder")}
                inputMode="numeric"
                autoFocus
                dir="ltr"
                className="font-mono"
              />
              <Button type="submit" size="icon" className="h-10 w-10 shrink-0">
                <ScanLine size={16} />
              </Button>
            </form>
          </div>

          {loading ? (
            <div className="card flex items-center justify-center gap-2 p-10 text-muted">
              <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
            </div>
          ) : notFound ? (
            <div className="card p-6 text-center text-sm font-semibold text-amber-700">{t("scan.notFound")}</div>
          ) : product ? (
            <div className="card overflow-hidden">
              <div className="flex gap-4 p-4">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-border bg-slate-100">
                  {product.mediaAssetPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.mediaAssetPath} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted"><Package size={28} /></div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-extrabold text-ink">{product.name}</div>
                  <div className="text-xs text-muted">{categoryLabel(product.category, lang)} · <span dir="ltr" className="font-mono">{product.barcode}</span></div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-primary tnum">{jod(product.sellingPrice, lang)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-xs text-muted">{t("scan.stock")}:</span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-extrabold tnum",
                        product.stockQty <= 0
                          ? "bg-red-100 text-red-700"
                          : product.stockQty <= product.lowStockThreshold
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-700",
                      )}
                    >
                      {num(product.stockQty, lang)}
                      {product.stockQty <= 0 ? ` · ${t("scan.outOfStock")}` : product.stockQty <= product.lowStockThreshold ? ` · ${t("scan.lowStock")}` : ""}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-2 border-t border-border p-4">
                <Button onClick={() => sell(1)} disabled={busy || product.stockQty <= 0} className="w-full">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Minus size={16} />} {t("scan.sellOne")}
                </Button>
                <div className="flex items-center gap-2">
                  <div className="flex flex-1 items-center gap-1 rounded-xl border border-border p-1">
                    <Button variant="ghost" size="icon" onClick={() => receive(5)} disabled={busy}>
                      <Plus size={15} /> 5
                    </Button>
                    <span className="flex-1 text-center text-xs font-bold text-muted">{t("scan.receive")} +5</span>
                    <Button variant="ghost" size="icon" onClick={() => receive(10)} disabled={busy}>
                      <Plus size={15} /> 10
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Input value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} inputMode="numeric" dir="ltr" className="w-24 font-mono" />
                  <Button variant="outline" onClick={adjust} disabled={busy} className="flex-1">
                    <Boxes size={15} /> {t("scan.adjust")}
                  </Button>
                </div>
              </div>

              <div className="border-t border-border p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-muted">
                  <History size={13} /> {t("scan.recentMovements")}
                </div>
                {movements.length === 0 ? (
                  <p className="text-xs text-muted">{t("scan.noMovements")}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {movements.map((m) => (
                      <li key={m.id} className="flex items-center justify-between text-xs">
                        <span className={cn("font-bold", m.qty < 0 ? "text-rose-600" : "text-emerald-600")}>
                          {t(`movements.${m.type}`)} {m.qty > 0 ? `+${m.qty}` : m.qty}
                        </span>
                        <span className="text-muted tnum">{new Date(m.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="card p-8 text-center text-sm text-muted">
              <ScanLine size={30} className="mx-auto mb-2 text-slate-300" />
              {t("scan.cameraHint")}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
