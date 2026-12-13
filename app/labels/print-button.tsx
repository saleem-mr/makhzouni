"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/components/LanguageProvider";

export function PrintButton() {
  const { t } = useLanguage();
  return (
    <Button onClick={() => window.print()} className="shadow-sm">
      <Printer size={16} /> {t("labels.print")}
    </Button>
  );
}
