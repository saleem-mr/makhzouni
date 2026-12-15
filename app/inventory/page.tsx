"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search, LayoutGrid, List, Pencil, Trash2, Sparkles, ArrowUpDown, Loader2, Package, Boxes, ScanLine, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ProductForm, emptyDraft, CATEGORIES, type ProductDraft } from "@/components/ProductForm";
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
  lastSoldDate: string;
  mediaAssetPath: string | null;
  daysStagnant: number;
};

type ViewMode = "grid" | "list";
const VIEW_KEY = "makhzouni.inventory.view";

export default function InventoryPage() {
  const { t, lang } = useLanguage();
  const [products, setProducts] = React.useState<Product[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [stagnantOnly, setStagnantOnly] = React.useState(false);
  const [sort, setSort] = React.useState("stagnant");
  const [view, setView] = React.useState<ViewMode>("grid");

  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState<ProductDraft | null>(null);
  const [confirmDel, setConfirmDel] = React.useState<Product | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const { push } = useToast();

  React.useEffect(() => {
    const v = localStorage.getItem(VIEW_KEY) as ViewMode | null;
    if (v === "grid" || v === "list") setView(v);
  }, []);
  React.useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  const load = React.useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("limit", "300");
    params.set("sort", sort);
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (!stagnantOnly) params.set("all", "1");
    const r = await fetch(`/api/products?${params.toString()}`, { cache: "no-store" });
    const d = await r.json();
    setProducts(d.products || []);
    setTotal(d.total ?? d.products?.length ?? 0);
    setLoading(false);
  }, [q, category, stagnantOnly, sort]);

  React.useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  function openCreate() {
    setEditing(emptyDraft());
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setEditing({
      id: p.id,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      lastSoldDate: p.lastSoldDate,
      mediaAssetPath: p.mediaAssetPath,
      barcode: p.barcode,
    });
    setShowForm(true);
  }

  async function doDelete(p: Product) {
    setBusy(p.id);
    try {
      const r = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error("delete_failed");
      push(t("inventory.deleted"), "success");
      setConfirmDel(null);
      await load();
    } catch (e: any) {
      push(`${t("inventory.deleteFailed")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">
            <Boxes size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("inventory.title")}</h1>
          <p className="mt-1.5 text-sm text-muted">{t("inventory.subtitle", { count: num(total, lang) })}</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export/inventory" className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-sm transition hover:border-primary/40">
            <Download size={16} /> {t("inventory.exportExcel")}
          </a>
          <Link href="/scan" className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-sm transition hover:border-primary/40">
            <ScanLine size={16} /> {t("nav.scan")}
          </Link>
          <Button onClick={openCreate} className="shadow-lg shadow-primary/20">
            <Plus size={17} /> {t("inventory.newProduct")}
          </Button>
        </div>
      </header>

      <div className="card sticky top-3 z-20 flex flex-wrap items-center gap-2.5 p-3 shadow-sm backdrop-blur sm:p-3.5">
        <div className="relative min-w-[210px] flex-1">
          <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("inventory.searchPlaceholder")} className="ps-10" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto">
          <option value="">{t("inventory.allCategories")}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{categoryLabel(c, lang)}</option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto">
          <option value="stagnant">{t("inventory.mostStagnant")}</option>
          <option value="price_asc">{t("inventory.cheapestFirst")}</option>
          <option value="price_desc">{t("inventory.mostExpensiveFirst")}</option>
          <option value="qty_desc">{t("inventory.highestQuantity")}</option>
          <option value="newest">{t("inventory.newest")}</option>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:border-primary/40">
          <input type="checkbox" checked={stagnantOnly} onChange={(e) => setStagnantOnly(e.target.checked)} className="h-4 w-4 accent-primary" />
          {t("inventory.stagnantOnly")}
        </label>
        <div className="ms-auto flex overflow-hidden rounded-xl border border-border bg-slate-50 p-1">
          <button
            onClick={() => setView("grid")}
            className={cn("rounded-lg px-3 py-1.5 transition", view === "grid" ? "bg-primary text-white shadow-sm" : "text-muted hover:text-ink")}
            aria-label={t("inventory.gridView")}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            onClick={() => setView("list")}
            className={cn("rounded-lg px-3 py-1.5 transition", view === "list" ? "bg-primary text-white shadow-sm" : "text-muted hover:text-ink")}
            aria-label={t("inventory.listView")}
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted">
          <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
        </div>
      ) : products.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-14 text-center text-muted sm:p-16">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
            <Package size={30} />
          </span>
          <p className="max-w-md font-medium leading-7">{t("inventory.empty")}</p>
          <Button variant="outline" onClick={openCreate}>
            <Plus size={16} /> {t("inventory.newProduct")}
          </Button>
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <article key={p.id} className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl">
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                {p.mediaAssetPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.mediaAssetPath} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted"><Package size={30} /></div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/25 to-transparent" />
                <span className="absolute start-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-slate-700 shadow-sm backdrop-blur">
                  {categoryLabel(p.category, lang)}
                </span>
                {p.daysStagnant >= 45 ? (
                  <span className="absolute end-2.5 top-2.5 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-white shadow tnum">
                    {t("inventory.stagnantDays", { days: num(p.daysStagnant, lang) })}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <div className="truncate font-extrabold leading-tight text-ink" title={p.name}>{p.name}</div>
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  {p.id}
                  {p.barcode ? <span dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{p.barcode}</span> : null}
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-lg font-extrabold text-primary tnum">{jod(p.sellingPrice, lang)}</span>
                  <span className="text-xs text-muted tnum">{t("inventory.cost")} {jod(p.costPrice, lang)}</span>
                </div>
                <div className="text-xs text-muted tnum">{t("inventory.quantityLabel")}: {num(p.stockQty, lang)}</div>
                <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3">
                  <Link href={`/run?product=${p.id}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary/10 py-2.5 text-xs font-extrabold text-primary transition hover:bg-primary hover:text-white">
                    <Sparkles size={14} /> {t("inventory.offerPlan")}
                  </Link>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label={t("inventory.editProduct")}>
                    <Pencil size={15} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setConfirmDel(p)} aria-label={t("inventory.deleteProduct")} className="hover:text-danger">
                    <Trash2 size={15} />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50/80 text-muted">
                <tr className="text-start">
                  <th className="px-4 py-3.5 text-start font-bold">{t("inventory.product")}</th>
                  <th className="px-3 py-3.5 text-start font-bold">{t("inventory.category")}</th>
                  <th className="px-3 py-3.5 text-start font-bold">{t("inventory.cost")}</th>
                  <th className="px-3 py-3.5 text-start font-bold">{t("inventory.selling")}</th>
                  <th className="px-3 py-3.5 text-start font-bold">{t("inventory.quantityLabel")}</th>
                  <th className="px-3 py-3.5 text-start font-bold">
                    <span className="inline-flex items-center gap-1">{t("inventory.stagnation")} <ArrowUpDown size={13} /></span>
                  </th>
                  <th className="px-3 py-3.5" />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-t border-border transition hover:bg-blue-50/40">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-border bg-slate-100">
                          {p.mediaAssetPath ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.mediaAssetPath} alt="" className="h-full w-full object-cover" />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-ink">{p.name}</div>
                          <div className="flex items-center gap-1.5 text-xs text-muted">
                            {p.id}
                            {p.barcode ? <span dir="ltr" className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{p.barcode}</span> : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted">{categoryLabel(p.category, lang)}</td>
                    <td className="px-3 py-2.5 tnum">{jod(p.costPrice, lang)}</td>
                    <td className="px-3 py-2.5 font-extrabold text-ink tnum">{jod(p.sellingPrice, lang)}</td>
                    <td className="px-3 py-2.5 tnum">{num(p.stockQty, lang)}</td>
                    <td className="px-3 py-2.5">
                      <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-extrabold tnum", p.daysStagnant >= 45 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600")}>
                        {num(p.daysStagnant, lang)} {t("inventory.daysWord")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/run?product=${p.id}`} className="rounded-xl bg-primary/10 px-3 py-2 text-xs font-extrabold text-primary transition hover:bg-primary hover:text-white">
                          {t("inventory.offerPlan")}
                        </Link>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label={t("inventory.editProduct")}>
                          <Pencil size={15} />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setConfirmDel(p)} aria-label={t("inventory.deleteProduct")} className="hover:text-danger">
                          <Trash2 size={15} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing?.id ? t("inventory.editProduct") : t("inventory.newProduct")} wide>
        {editing ? (
          <ProductForm
            initial={editing}
            mode={editing.id ? "edit" : "create"}
            onDone={async () => {
              setShowForm(false);
              await load();
            }}
            onCancel={() => setShowForm(false)}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(confirmDel)}
        onClose={() => setConfirmDel(null)}
        title={t("inventory.confirmDeleteTitle")}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={() => confirmDel && doDelete(confirmDel)} disabled={busy === confirmDel?.id}>
              {busy === confirmDel?.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              {t("common.delete permanently")}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-7 text-muted">
          {t("inventory.deleteConfirm", { name: confirmDel?.name || "" })}
        </p>
      </Modal>
    </div>
  );
}
