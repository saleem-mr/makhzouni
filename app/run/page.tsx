"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { useLanguage } from "@/components/LanguageProvider";

export default function RunPage() {
  return (
    <React.Suspense fallback={<ChatFallback />}>
      <RunInner />
    </React.Suspense>
  );
}

function ChatFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex h-full min-h-[420px] items-center justify-center gap-2 text-muted">
      <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
    </div>
  );
}

function RunInner() {
  const searchParams = useSearchParams();
  const product = searchParams.get("product");
  const conv = searchParams.get("c");
  return <ChatWorkspace initialProductId={product ?? undefined} initialConversationId={conv ?? undefined} />;
}
