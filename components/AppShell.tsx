"use client";

import { usePathname } from "next/navigation";
import { Sidebar, MobileNav } from "@/components/Sidebar";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAgent = pathname === "/run";

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-ink">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav />
        <main
          className={cn(
            "min-h-0 flex-1",
            isAgent
              ? "flex flex-col overflow-hidden p-0"
              : "overflow-y-auto px-4 py-5 sm:px-6 sm:py-7 lg:px-8",
          )}
        >
          {isAgent ? (
            children
          ) : (
            <div key={pathname || "/"} className="page-enter mx-auto w-full max-w-[1440px]">
              {children}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
