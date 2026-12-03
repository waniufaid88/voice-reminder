"use client";

import { Home, Bell, ListChecks, FilePenLine, Users } from "lucide-react";

type NavTab = "all" | "note" | "reminder" | "list" | "teams";

interface MobileBottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const NAV_ITEMS: Array<{
  tab: NavTab;
  label: string;
  Icon: typeof Home;
}> = [
    { tab: "all", label: "Home", Icon: Home },
    { tab: "reminder", label: "Reminders", Icon: Bell },
    { tab: "list", label: "Lists", Icon: ListChecks },
    { tab: "note", label: "Notes", Icon: FilePenLine },
    { tab: "teams", label: "Teams", Icon: Users },
  ];

export function MobileBottomNav({
  activeTab,
  onTabChange,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 rounded-t-2xl border-t border-zinc-200/75 dark:border-white/[0.08] bg-white/95 dark:bg-[#101018]/95 backdrop-blur-lg px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] select-none shadow-[0_-8px_24px_-6px_rgba(0,0,0,0.16)]"
    >
      <div className="grid grid-cols-5 items-center">
        {NAV_ITEMS.map(({ tab, label, Icon }) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onTabChange(tab)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center py-1 cursor-pointer transition-colors ${isActive
                ? "text-[#1d7a8f] dark:text-[#5fb8cc] font-semibold"
                : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-medium"
                }`}
            >
              <Icon
                className={`h-5 w-5 transition-transform ${isActive && tab === "all"
                  ? "fill-[#1d7a8f]/20 text-[#1d7a8f] dark:fill-[#1d7a8f]/35 dark:text-[#5fb8cc]"
                  : isActive
                    ? "stroke-[2.1]"
                    : "stroke-[1.75]"
                  }`}
              />
              <span className="text-[11px] mt-1 leading-none tracking-tight">
                {label}
              </span>
              <span
                className={`mt-1.5 h-[2px] w-10 rounded-full transition-opacity ${isActive
                  ? "bg-[#1d7a8f] dark:bg-[#5fb8cc] opacity-100"
                  : "bg-transparent opacity-0"
                  }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
