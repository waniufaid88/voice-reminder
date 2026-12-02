"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import toast from "react-hot-toast";
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePenLine,
  ListTodo,
  Loader2,
  MoreVertical,
  Pencil,
  Pin,
  SearchX,
  Trash2,
  Users,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { ItemRecord } from "@/components/ItemCard";
import { cleanChecklistItem } from "@/lib/checklist-cleaner";
import { formatAudioDuration, formatReadableDueDate } from "@/lib/date-utils";
import { formatDetailedError } from "@/lib/error-utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface HomeTeamSummary {
  _id: Id<"teams">;
  name: string;
  description?: string;
  userRole: "owner" | "admin" | "member";
  memberCount: number;
  reminderCount: number;
  totalReminders: number;
}

interface HomeOverviewProps {
  userId: Id<"users">;
  rawItems: ItemRecord[];
  myTeams: HomeTeamSummary[] | undefined;
  currentTime: number;
  searchQuery: string;
  selectedTag: string | null;
  onEditItem: (item: ItemRecord) => void;
  onNavigateToItem: (item: ItemRecord) => void;
  onOpenTeamReminder: (teamId: Id<"teams">, reminderId?: string) => void;
  onClearSearch: () => void;
}

type CardVariant = "reminder" | "list" | "note" | "team";

const CARD_STYLES: Record<
  CardVariant,
  {
    container: string;
    iconBox: string;
    badge: string;
  }
> = {
  reminder: {
    container:
      "border-amber-400/80 bg-gradient-to-r from-amber-50/90 via-white to-amber-50/40 dark:border-amber-400/65 dark:from-[#261e12] dark:via-[#1a1513] dark:to-[#15121d]",
    iconBox:
      "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
    badge:
      "bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300",
  },
  list: {
    container:
      "border-emerald-400/80 bg-gradient-to-r from-emerald-50/90 via-white to-emerald-50/40 dark:border-emerald-400/65 dark:from-[#0f241f] dark:via-[#111c1c] dark:to-[#121622]",
    iconBox:
      "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
    badge:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300",
  },
  note: {
    container:
      "border-sky-400/80 bg-gradient-to-r from-sky-50/90 via-white to-sky-50/40 dark:border-sky-400/65 dark:from-[#101e33] dark:via-[#11192a] dark:to-[#121524]",
    iconBox:
      "bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400",
    badge:
      "bg-sky-100 text-sky-800 dark:bg-sky-500/25 dark:text-sky-300",
  },
  team: {
    container:
      "border-purple-400/80 bg-gradient-to-r from-purple-50/90 via-white to-purple-50/40 dark:border-purple-400/65 dark:from-[#221538] dark:via-[#19132c] dark:to-[#151226]",
    iconBox:
      "bg-gradient-to-tr from-purple-600 to-violet-500 text-white shadow-sm shadow-purple-600/30",
    badge:
      "bg-purple-100 text-purple-800 dark:bg-purple-500/25 dark:text-purple-200",
  },
};

function matchesSearchAndTag(
  item: ItemRecord,
  searchQuery: string,
  selectedTag: string | null,
  extraText?: string
): boolean {
  if (selectedTag && !item.tags.includes(selectedTag)) return false;
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;

  const matchesTitle = item.title.toLowerCase().includes(q);
  const matchesContent = item.content.toLowerCase().includes(q);
  const matchesTag = item.tags.some((t) => t.toLowerCase().includes(q));
  const matchesChecklist = item.checklist?.some((ci) =>
    ci.text.toLowerCase().includes(q)
  );
  const matchesExtra = extraText ? extraText.toLowerCase().includes(q) : false;

  return Boolean(
    matchesTitle || matchesContent || matchesTag || matchesChecklist || matchesExtra
  );
}

interface CompactHomeCardProps {
  variant: CardVariant;
  title: string;
  badgeText: string;
  badgeClassName?: string;
  subtitle: string;
  subtitleIcon?: "clock" | "check" | "none";
  isPinned: boolean;
  canPin?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  isReminder?: boolean;
  isReminderCompleted?: boolean;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onCardClick: () => void;
  onTogglePin: () => void;
  onToggleDone?: () => void;
  onEdit?: () => void;
  onViewInSection: () => void;
  viewInSectionLabel: string;
  onRequestDelete?: () => void;
}

function CompactHomeCard({
  variant,
  title,
  badgeText,
  badgeClassName,
  subtitle,
  subtitleIcon = "none",
  isPinned,
  canPin = true,
  canEdit = true,
  canDelete = true,
  isReminder = false,
  isReminderCompleted = false,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onCardClick,
  onTogglePin,
  onToggleDone,
  onEdit,
  onViewInSection,
  viewInSectionLabel,
  onRequestDelete,
}: CompactHomeCardProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const styles = CARD_STYLES[variant];

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onCloseMenu();
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseMenu();
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isMenuOpen, onCloseMenu]);

  const renderLeftIcon = () => {
    switch (variant) {
      case "reminder":
        return <Bell className="h-5 w-5 fill-current" />;
      case "list":
        return <ListTodo className="h-5 w-5" />;
      case "note":
        return <FilePenLine className="h-5 w-5" />;
      case "team":
        return <Users className="h-5 w-5" />;
    }
  };

  return (
    <div
      onClick={onCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onCardClick();
        }
      }}
      className={`group relative flex items-center gap-3 rounded-2xl border px-3.5 py-3.5 shadow-xs transition-shadow hover:shadow-md cursor-pointer ${isMenuOpen ? "z-50" : "z-0"
        } ${styles.container}`}
    >
      {/* Left Type Icon */}
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles.iconBox}`}
      >
        {renderLeftIcon()}
      </div>

      {/* Main Info */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm sm:text-[15px] font-bold text-zinc-900 dark:text-white leading-snug">
            {title}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-none ${badgeClassName || styles.badge
              }`}
          >
            {badgeText}
          </span>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300/80 min-w-0">
          {subtitleIcon === "clock" && (
            <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-400" />
          )}
          {subtitleIcon === "check" && (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-400" />
          )}
          <span className="truncate">{subtitle}</span>
        </p>
      </div>

      {/* Pin + Context Menu */}
      <div
        className="flex items-center gap-0.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        {canPin && (
          <button
            type="button"
            onClick={onTogglePin}
            title={isPinned ? "Unpin" : "Pin"}
            aria-label={isPinned ? "Unpin item" : "Pin item"}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${isPinned
              ? "text-purple-600 bg-purple-100/70 dark:text-purple-300 dark:bg-purple-500/20"
              : "text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              }`}
          >
            <Pin className={`h-4 w-4 ${isPinned ? "fill-current" : ""}`} />
          </button>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={onToggleMenu}
            aria-expanded={isMenuOpen}
            aria-label="More actions"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-zinc-200/90 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-[#19152e] z-50">
              {isReminder && onToggleDone && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onToggleDone();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isReminderCompleted ? "Mark Pending" : "Mark Done"}</span>
                </button>
              )}

              {canEdit && onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onEdit();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                  <span>Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onViewInSection();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                <span>{viewInSectionLabel}</span>
              </button>

              {canDelete && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRequestDelete();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50/70 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TeamUpcomingItemEntry {
  team: HomeTeamSummary;
  item: ItemRecord;
}

function TeamUpcomingCollector({
  team,
  userId,
  onReport,
}: {
  team: HomeTeamSummary;
  userId: Id<"users">;
  onReport: (teamId: Id<"teams">, items: ItemRecord[] | null) => void;
}) {
  const teamItems = useQuery(api.items.listByTeam, {
    teamId: team._id,
    userId,
  });

  useEffect(() => {
    const t = setTimeout(() => {
      onReport(team._id, (teamItems as ItemRecord[] | undefined) ?? null);
    }, 0);
    return () => {
      clearTimeout(t);
    };
  }, [team._id, teamItems, onReport]);

  useEffect(() => {
    return () => {
      setTimeout(() => {
        onReport(team._id, null);
      }, 0);
    };
  }, [team._id, onReport]);

  return null;
}

export function HomeOverview({
  userId,
  rawItems,
  myTeams,
  currentTime,
  searchQuery,
  selectedTag,
  onEditItem,
  onNavigateToItem,
  onOpenTeamReminder,
  onClearSearch,
}: HomeOverviewProps) {
  const togglePin = useMutation(api.items.togglePin);
  const toggleReminderStatus = useMutation(api.items.toggleReminderStatus);
  const deleteItem = useMutation(api.items.deleteItem);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [itemPendingDelete, setItemPendingDelete] = useState<ItemRecord | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [teamItemsById, setTeamItemsById] = useState<
    Record<string, ItemRecord[]>
  >({});

  const handleTeamReport = useCallback(
    (teamId: Id<"teams">, items: ItemRecord[] | null) => {
      setTeamItemsById((prev) => {
        if (!items) {
          if (!(teamId in prev)) return prev;
          const next = { ...prev };
          delete next[teamId];
          return next;
        }
        return { ...prev, [teamId]: items };
      });
    },
    []
  );

  const handleCloseMenu = useCallback(() => {
    setOpenMenuId(null);
  }, []);

  const isFiltered = Boolean(searchQuery.trim() || selectedTag);

  // Personal items: strictly 1 soonest upcoming reminder, 1 newest list, 1 newest note (or all matches when searching)
  const { reminders, lists, notes } = useMemo(() => {
    const matching = rawItems.filter((item) =>
      matchesSearchAndTag(item, searchQuery, selectedTag)
    );

    if (isFiltered) {
      return {
        reminders: matching
          .filter((item) => item.type === "reminder")
          .sort(
            (a, b) =>
              (a.dueDate ?? Number.MAX_SAFE_INTEGER) -
              (b.dueDate ?? Number.MAX_SAFE_INTEGER)
          ),
        lists: matching
          .filter((item) => item.type === "list")
          .sort((a, b) => b.createdAt - a.createdAt),
        notes: matching
          .filter((item) => item.type === "note")
          .sort((a, b) => b.createdAt - a.createdAt),
      };
    }

    const upcomingReminder = matching
      .filter(
        (item) =>
          item.type === "reminder" &&
          item.reminderStatus !== "completed" &&
          item.dueDate !== undefined &&
          (currentTime === 0 || item.dueDate > currentTime)
      )
      .sort((a, b) => a.dueDate! - b.dueDate!)
      .slice(0, 1);

    const latestList = matching
      .filter((item) => item.type === "list")
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 1);

    const latestNote = matching
      .filter((item) => item.type === "note")
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 1);

    return {
      reminders: upcomingReminder,
      lists: latestList,
      notes: latestNote,
    };
  }, [rawItems, searchQuery, selectedTag, isFiltered, currentTime]);

  // Aggregate team reminders across all user's teams: pick strictly 1 soonest upcoming overall (or all matches when searching)
  const displayedTeamEntries = useMemo<TeamUpcomingItemEntry[]>(() => {
    if (!myTeams || myTeams.length === 0) return [];

    const teamMap = new Map(myTeams.map((t) => [String(t._id), t]));
    const entries: TeamUpcomingItemEntry[] = [];

    for (const [teamId, items] of Object.entries(teamItemsById)) {
      const team = teamMap.get(teamId);
      if (!team) continue;

      for (const item of items) {
        if (item.type !== "reminder") continue;
        const isDeletedForUser = (
          item as ItemRecord & { deletedByUserIds?: Id<"users">[] }
        ).deletedByUserIds?.includes(userId);
        if (isDeletedForUser) continue;

        const isCompletedForUser =
          Boolean(item.completedByUserIds?.includes(userId)) ||
          item.reminderStatus === "completed";

        if (!isFiltered) {
          const isUpcoming =
            !isCompletedForUser &&
            item.dueDate !== undefined &&
            (currentTime === 0 || item.dueDate > currentTime);
          if (!isUpcoming) continue;
        }

        if (!matchesSearchAndTag(item, searchQuery, selectedTag, team.name)) {
          continue;
        }

        entries.push({ team, item });
      }
    }

    entries.sort(
      (a, b) =>
        (a.item.dueDate ?? Number.MAX_SAFE_INTEGER) -
        (b.item.dueDate ?? Number.MAX_SAFE_INTEGER)
    );

    return isFiltered ? entries : entries.slice(0, 1);
  }, [myTeams, teamItemsById, userId, isFiltered, currentTime, searchQuery, selectedTag]);

  const handleTogglePin = async (item: ItemRecord) => {
    try {
      await togglePin({
        itemId: item._id,
        userId,
      });
    } catch (err: unknown) {
      toast.error(formatDetailedError(err, "Pin"));
    }
  };

  const handleToggleDone = async (item: ItemRecord) => {
    const nextStatus =
      item.reminderStatus === "completed" ? "pending" : "completed";
    try {
      await toggleReminderStatus({
        itemId: item._id,
        targetStatus: nextStatus,
        userId,
      });
      toast.success(
        nextStatus === "completed" ? "Reminder completed!" : "Marked pending"
      );
    } catch (err: unknown) {
      toast.error(formatDetailedError(err, "Update Reminder"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemPendingDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteItem({
        itemId: itemPendingDelete._id,
        userId,
      });
      toast.success("Item deleted");
      setItemPendingDelete(null);
    } catch (err: unknown) {
      toast.error(formatDetailedError(err, "Delete"));
    } finally {
      setIsDeleting(false);
    }
  };

  const getReminderBadge = (item: ItemRecord) => {
    if (item.reminderStatus === "completed") {
      return {
        text: "Completed",
        className:
          "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300",
      };
    }
    if (item.dueDate && currentTime > 0 && item.dueDate < currentTime) {
      return {
        text: "Overdue",
        className:
          "bg-rose-100 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300",
      };
    }
    return {
      text: "Upcoming",
      className: CARD_STYLES.reminder.badge,
    };
  };

  const getListSubtitle = (item: ItemRecord) => {
    if (item.checklist && item.checklist.length > 0) {
      const cleaned = item.checklist
        .map((c) => cleanChecklistItem(c.text))
        .filter(Boolean);
      if (cleaned.length > 0) {
        return cleaned.join(", ");
      }
    }
    return item.content?.trim() || "Checklist";
  };

  const getNoteSubtitle = (item: ItemRecord) => {
    if (item.content?.trim()) return item.content.trim();
    if (item.audioStorageId) {
      return `Voice note${item.audioDuration ? ` (${formatAudioDuration(item.audioDuration)})` : ""
        }`;
    }
    return "Note";
  };

  const totalDisplayedCards =
    reminders.length + lists.length + notes.length + displayedTeamEntries.length;

  const reminderSectionHasOpenMenu = reminders.some((r) => openMenuId === r._id);
  const listSectionHasOpenMenu = lists.some((l) => openMenuId === l._id);
  const noteSectionHasOpenMenu = notes.some((n) => openMenuId === n._id);
  const teamSectionHasOpenMenu = displayedTeamEntries.some(
    ({ item }) => openMenuId === `team-${item._id}`
  );

  return (
    <div className="space-y-4 pb-4">
      {/* Headless subscriptions for team upcoming reminders */}
      {myTeams?.map((team) => (
        <TeamUpcomingCollector
          key={team._id}
          team={team}
          userId={userId}
          onReport={handleTeamReport}
        />
      ))}

      {/* Upcoming Reminder Section (Amber) */}
      {reminders.length > 0 && (
        <section className={`relative space-y-1.5 ${reminderSectionHasOpenMenu ? "z-40" : "z-0"}`}>
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {isFiltered ? `Reminders (${reminders.length})` : "Upcoming Reminder"}
          </p>
          <div className="space-y-2.5">
            {reminders.map((item) => {
              const badge = getReminderBadge(item);
              const dueLabel = item.dueDate
                ? formatReadableDueDate(item.dueDate)
                : item.content?.trim() || "Reminder";

              return (
                <CompactHomeCard
                  key={item._id}
                  variant="reminder"
                  title={item.title}
                  badgeText={badge.text}
                  badgeClassName={badge.className}
                  subtitle={dueLabel}
                  subtitleIcon="clock"
                  isPinned={item.isPinned}
                  isReminder={true}
                  isReminderCompleted={item.reminderStatus === "completed"}
                  isMenuOpen={openMenuId === item._id}
                  onToggleMenu={() =>
                    setOpenMenuId(openMenuId === item._id ? null : item._id)
                  }
                  onCloseMenu={handleCloseMenu}
                  onCardClick={() => onNavigateToItem(item)}
                  onTogglePin={() => handleTogglePin(item)}
                  onToggleDone={() => handleToggleDone(item)}
                  onEdit={() => onEditItem(item)}
                  onViewInSection={() => onNavigateToItem(item)}
                  viewInSectionLabel="View in Reminders"
                  onRequestDelete={() => setItemPendingDelete(item)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Latest List Section (Emerald) */}
      {lists.length > 0 && (
        <section className={`relative space-y-1.5 ${listSectionHasOpenMenu ? "z-40" : "z-0"}`}>
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {isFiltered ? `Lists (${lists.length})` : "Latest List"}
          </p>
          <div className="space-y-2.5">
            {lists.map((item) => (
              <CompactHomeCard
                key={item._id}
                variant="list"
                title={item.title}
                badgeText="List"
                subtitle={getListSubtitle(item)}
                subtitleIcon="check"
                isPinned={item.isPinned}
                isMenuOpen={openMenuId === item._id}
                onToggleMenu={() =>
                  setOpenMenuId(openMenuId === item._id ? null : item._id)
                }
                onCloseMenu={handleCloseMenu}
                onCardClick={() => onNavigateToItem(item)}
                onTogglePin={() => handleTogglePin(item)}
                onEdit={() => onEditItem(item)}
                onViewInSection={() => onNavigateToItem(item)}
                viewInSectionLabel="View in Lists"
                onRequestDelete={() => setItemPendingDelete(item)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Latest Note Section (Sky Blue) */}
      {notes.length > 0 && (
        <section className={`relative space-y-1.5 ${noteSectionHasOpenMenu ? "z-40" : "z-0"}`}>
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            {isFiltered ? `Notes (${notes.length})` : "Latest Note"}
          </p>
          <div className="space-y-2.5">
            {notes.map((item) => (
              <CompactHomeCard
                key={item._id}
                variant="note"
                title={item.title}
                badgeText="Note"
                subtitle={getNoteSubtitle(item)}
                subtitleIcon="none"
                isPinned={item.isPinned}
                isMenuOpen={openMenuId === item._id}
                onToggleMenu={() =>
                  setOpenMenuId(openMenuId === item._id ? null : item._id)
                }
                onCloseMenu={handleCloseMenu}
                onCardClick={() => onNavigateToItem(item)}
                onTogglePin={() => handleTogglePin(item)}
                onEdit={() => onEditItem(item)}
                onViewInSection={() => onNavigateToItem(item)}
                viewInSectionLabel="View in Notes"
                onRequestDelete={() => setItemPendingDelete(item)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Team Reminder Section (Purple) */}
      {displayedTeamEntries.length > 0 && (
        <section className={`relative space-y-1.5 ${teamSectionHasOpenMenu ? "z-40" : "z-0"}`}>
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
            {isFiltered
              ? `Team Reminders (${displayedTeamEntries.length})`
              : "Upcoming Team Reminder"}
          </p>
          <div className="space-y-2.5">
            {displayedTeamEntries.map(({ team, item }) => {
              const isCreator =
                item.userId && String(item.userId) === String(userId);
              const isAdminOrOwner =
                team.userRole === "owner" || team.userRole === "admin";
              const isCompletedForUser =
                Boolean(item.completedByUserIds?.includes(userId)) ||
                item.reminderStatus === "completed";
              const isOverdue =
                !isCompletedForUser &&
                Boolean(item.dueDate && currentTime > 0 && item.dueDate < currentTime);
              const canManage = Boolean(isCreator || isAdminOrOwner);
              const canDelete = canManage || isCompletedForUser || isOverdue;

              const dueSuffix = item.dueDate
                ? ` · ${formatReadableDueDate(item.dueDate)}`
                : "";
              const subtitleText = `${item.title}${dueSuffix}`;
              const menuKey = `team-${item._id}`;

              return (
                <CompactHomeCard
                  key={item._id}
                  variant="team"
                  title={`Team: ${team.name}`}
                  badgeText="Team"
                  subtitle={subtitleText}
                  subtitleIcon="clock"
                  isPinned={Boolean(item.isPinned)}
                  canPin={canManage}
                  canEdit={canManage}
                  canDelete={canDelete}
                  isMenuOpen={openMenuId === menuKey}
                  onToggleMenu={() =>
                    setOpenMenuId(openMenuId === menuKey ? null : menuKey)
                  }
                  onCloseMenu={handleCloseMenu}
                  onCardClick={() => onOpenTeamReminder(team._id, item._id)}
                  onTogglePin={() => handleTogglePin(item)}
                  onEdit={() => onEditItem(item)}
                  onViewInSection={() => onOpenTeamReminder(team._id, item._id)}
                  viewInSectionLabel="Open Team"
                  onRequestDelete={() => setItemPendingDelete(item)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Empty Search / No Items Fallback */}
      {totalDisplayedCards === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-300/80 bg-white/70 px-6 py-10 text-center dark:border-zinc-800 dark:bg-[#141122]/70">
          {isFiltered ? (
            <div className="space-y-2">
              <SearchX className="mx-auto h-8 w-8 text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                No matching reminders, lists, or notes
              </p>
              <button
                type="button"
                onClick={onClearSearch}
                className="mt-1 inline-flex items-center rounded-full bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 transition-colors cursor-pointer"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                No upcoming reminders, recent lists, or notes yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tap the mic or type above to capture a reminder, shopping list, or note.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(itemPendingDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setItemPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this item?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{itemPendingDelete?.title}&rdquo; will be removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting} className="cursor-pointer">
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="!bg-rose-600 !text-white hover:!bg-rose-700 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
