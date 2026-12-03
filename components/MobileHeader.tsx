"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  Bell,
  Search,
  X,
  Sun,
  Moon,
  User,
  Users,
  LogOut,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface MobileHeaderProps {
  userName?: string;
  userImage?: string;
  userInitial: string;
  avatarError: boolean;
  onAvatarError: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  onEditProfile: () => void;
  onSelectTeams: () => void;
  onLogout: () => void;
}

export function MobileHeader({
  userName,
  userImage,
  userInitial,
  avatarError,
  onAvatarError,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search reminders, lists or notes...",
  onEditProfile,
  onSelectTeams,
  onLogout,
}: MobileHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!isSearchOpen) return;
    const t = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => clearTimeout(t);
  }, [isSearchOpen]);

  // Close profile dropdown on outside click or Escape key
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const isDark = mounted ? resolvedTheme === "dark" : true;

  return (
    <header className="md:hidden relative z-50 overflow-visible border-b border-zinc-200/70 dark:border-white/[0.08] bg-white/95 dark:bg-gradient-to-b dark:from-[#12111d] dark:to-[#0d0d16] backdrop-blur-md">
      {/* Very subtle decorative tint */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#1d7a8f]/10 dark:bg-[#1d7a8f]/12 blur-2xl" />
      </div>

      <div className="relative px-4 py-3 space-y-2.5">
        {/* Top Row: Brand Icon + Title/Subtitle + Search Toggle + User Avatar Dropdown */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1d7a8f] dark:bg-[#1d7a8f]/85 dark:border dark:border-[#1d7a8f]/40 text-white shadow-xs">
              <Bell className="h-5 w-5 stroke-[2]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight truncate">
                Voice<span className="text-[#1d7a8f] dark:text-[#5fb8cc]">Reminder</span>
              </h1>
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 leading-tight truncate">
                Everything organized.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Search Toggle Button */}
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsSearchOpen((prev) => !prev);
              }}
              aria-expanded={isSearchOpen}
              aria-label={isSearchOpen ? "Hide search" : "Search reminders, lists, or notes"}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                isSearchOpen || searchQuery.trim().length > 0
                  ? "border-[#1d7a8f]/45 bg-[#1d7a8f]/12 text-[#1d7a8f] dark:border-[#1d7a8f]/35 dark:bg-[#1d7a8f]/20 dark:text-[#5fb8cc]"
                  : "border-zinc-200/80 bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/[0.1]"
              }`}
            >
              {isSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              {!isSearchOpen && searchQuery.trim().length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#1d7a8f] ring-2 ring-white dark:ring-[#11101b]" />
              )}
            </button>

            {/* Avatar Trigger + Dropdown Menu */}
            <div className="relative shrink-0" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                aria-label="Open account menu"
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#1d7a8f] dark:bg-[#1d7a8f]/85 text-white font-bold text-sm shadow-xs ring-1 ring-[#1d7a8f]/40 active:scale-95 transition-transform cursor-pointer"
              >
              {userImage && !avatarError ? (
                <img
                  src={userImage}
                  alt={userName || "User avatar"}
                  className="h-full w-full rounded-full object-cover"
                  onError={onAvatarError}
                />
              ) : (
                <span className="select-none">{userInitial}</span>
              )}
              {/* Online status indicator dot */}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500/85 ring-2 ring-white dark:ring-[#11101b]" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-full mt-2.5 w-56 rounded-2xl border border-zinc-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-[#161522] z-50 animate-in fade-in slide-in-from-top-1">
                {/* Top pointer arrow aligned under avatar */}
                <div className="absolute -top-1.5 right-3.5 h-3 w-3 rotate-45 border-l border-t border-zinc-200/80 bg-white dark:border-white/10 dark:bg-[#161522]" />

                <div className="relative divide-y divide-zinc-100 dark:divide-white/[0.07] py-1">
                  {/* Appearance with Light/Dark Mode Toggle */}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2">
                    <span className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      {isDark ? (
                        <Moon className="h-4 w-4 text-[#5fb8cc]" />
                      ) : (
                        <Sun className="h-4 w-4 text-amber-500/80" />
                      )}
                      <span>Appearance</span>
                    </span>
                    <ThemeToggle variant="segmented" />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onEditProfile();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <User className="h-4 w-4 text-zinc-500 dark:text-zinc-300" />
                    <span>Edit Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onSelectTeams();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Users className="h-4 w-4 text-zinc-500 dark:text-zinc-300" />
                    <span>My Teams</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50/70 dark:text-rose-400 dark:hover:bg-rose-950/30 rounded-b-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Collapsible Bottom Row: Full-width Pill Search Input */}
        {isSearchOpen && (
          <div className="relative animate-in fade-in slide-in-from-top-1 duration-150">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 dark:text-zinc-400" />
            <input
              ref={searchInputRef}
              id="mobile-header-search-input"
              type="text"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsSearchOpen(false);
                }
              }}
              className="w-full rounded-full border border-zinc-200/90 bg-zinc-100/80 py-2.5 pl-10 pr-9 text-xs text-zinc-900 placeholder-zinc-400 focus:border-[#1d7a8f] focus:bg-white focus:outline-none dark:border-[#1d7a8f]/25 dark:bg-[#141720]/90 dark:text-zinc-100 dark:placeholder-zinc-400 dark:focus:border-[#1d7a8f]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
