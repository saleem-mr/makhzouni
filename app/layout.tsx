import type { Metadata } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { LanguageProvider } from "@/components/LanguageProvider";
import { ToastProvider } from "@/components/ui/Toast";
import type { Lang } from "@/lib/i18n";

const cairo = localFont({
  src: [
    { path: "./fonts/cairo-400.ttf", weight: "400", style: "normal" },
    { path: "./fonts/cairo-600.ttf", weight: "600", style: "normal" },
    { path: "./fonts/cairo-700.ttf", weight: "700", style: "normal" },
    { path: "./fonts/cairo-800.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "مخزوني | Makhzouni — Inventory & Sourcing Agent",
  description:
    "وكيل ذكي لإدارة المخزون الراكد واقتراح منتجات جديدة للبيع. An AI agent for clearing stagnant stock and sourcing products.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies();
  const initialLang: Lang = cookieStore.get("makhzouni-lang")?.value === "en" ? "en" : "ar";

  return (
    <html
      lang={initialLang}
      dir={initialLang === "ar" ? "rtl" : "ltr"}
      className={`${cairo.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <LanguageProvider initialLang={initialLang}>
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
