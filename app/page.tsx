"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import toast from "react-hot-toast";
import {
  LogOut,
  ChevronDown,
  ChevronUp,
  Users,
  ChevronRight,
  Palette,
  Pencil,
  Camera,
  Loader2,
  CheckSquare,
  Trash2,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { getCurrentUserAction, logoutAction } from "./actions/auth";
import { formatDetailedError } from "@/lib/error-utils";
import { SmartCaptureBar } from "@/components/SmartCaptureBar";
import { ItemCard, ItemRecord } from "@/components/ItemCard";
import { FilterBar } from "@/components/FilterBar";
import { EditItemDialog } from "@/components/EditItemDialog";
import { NotificationWatcher } from "@/components/NotificationWatcher";
import { StructuredItemData } from "@/components/ItemPreviewDialog";
import { TabBasedReminderDashboard } from "@/components/TabBasedReminderDashboard";
import { TeamsSection } from "@/components/TeamsSection";
import { HomeOverview, HomeTeamSummary } from "@/components/HomeOverview";
import { MobileHeader } from "@/components/MobileHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    _id: string;
    name: string;
    email: string;
    image?: string;
  } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Real-time reactive user profile from Convex
  const userProfile = useQuery(
    api.users.getProfile,
    user?._id ? { userId: user._id as Id<"users"> } : "skip"
  );
  const activeUser = userProfile || user;

  // Filter & Search states (Home is the default landing tab)
  const [activeTab, setActiveTab] = useState<"all" | "note" | "reminder" | "list" | "teams">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);

  // Sub-tabs for Lists view ("active" vs "completed")
  const [listSubTab, setListSubTab] = useState<"active" | "completed">("active");
  const [recentlyCompletedListIds, setRecentlyCompletedListIds] = useState<Set<string>>(new Set());

  // Helper to determine whether a list has 100% completed checklist items
  const isItemCompletedList = useCallback(
    (item: { type: string; checklist?: Array<{ completed: boolean }> }) => {
      if (item.type !== "list") return false;
      const total = item.checklist?.length || 0;
      if (total === 0) return false;
      const completed = item.checklist?.filter((ci) => ci.completed).length || 0;
      return completed === total;
    },
    []
  );

  // Smooth 1.5-second completion delay before moving card out of Active
  const handleListCompleted = useCallback((itemId: string) => {
    setRecentlyCompletedListIds((prev) => new Set(prev).add(itemId));
    setTimeout(() => {
      setRecentlyCompletedListIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }, 1500);
  }, []);

  // Targeted reminder for notification navigation & pulsing highlight
  const [targetReminderId, setTargetReminderId] = useState<string | null>(null);
  const [targetTeamId, setTargetTeamId] = useState<Id<"teams"> | null>(null);

  const navigateToReminder = useCallback((itemId: string, teamId?: string | null) => {
    setTargetReminderId(itemId);
    if (teamId) {
      setTargetTeamId(teamId as Id<"teams">);
      setActiveTab("teams");
    } else {
      setTargetTeamId(null);
      setActiveTab("reminder");
    }
  }, []);

  // Listen for notification navigation from Service Worker, in-app banner, or URL query parameters
  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Initial URL parameters check (?reminderId=...&teamId=...)
    try {
      const params = new URLSearchParams(window.location.search);
      const reminderId = params.get("reminderId");
      const teamId = params.get("teamId");
      if (reminderId) {
        navigateToReminder(reminderId, teamId);
        // Clean URL to prevent re-triggering on manual refresh
        const newUrl = window.location.pathname;
        window.history.replaceState({}, "", newUrl);
      }
    } catch { }

    // 2. Service Worker push message listener
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "NAVIGATE_TO_REMINDER") {
        const { itemId, teamId } = event.data;
        if (itemId) {
          navigateToReminder(itemId, teamId);
        }
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    // 3. Custom in-app event listener (e.g. from NotificationWatcher floating banner)
    const handleCustomNav = (event: Event) => {
      const customEvent = event as CustomEvent<{ itemId: string; teamId?: string | null }>;
      if (customEvent.detail?.itemId) {
        navigateToReminder(customEvent.detail.itemId, customEvent.detail.teamId);
      }
    };

    window.addEventListener("navigateToReminder", handleCustomNav);

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      window.removeEventListener("navigateToReminder", handleCustomNav);
    };
  }, [navigateToReminder]);

  // Scroll & highlight targeted list/note when navigating from Home
  useEffect(() => {
    if (!targetReminderId || (activeTab !== "list" && activeTab !== "note")) {
      return;
    }

    const scrollTimer = setTimeout(() => {
      const el = document.getElementById(`item-${targetReminderId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 250);

    const clearTimer = setTimeout(() => {
      setTargetReminderId(null);
    }, 3500);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
  }, [targetReminderId, activeTab]);

  // Account Dialog (Mobile & Desktop)
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  // Full Profile Image Viewer Dialog (Displays profile image only, no settings)
  const [isProfileImageViewerOpen, setIsProfileImageViewerOpen] = useState(false);

  // Edit Profile Dialog state
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState("");
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [isPhotoRemoved, setIsPhotoRemoved] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stickyHeaderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stickyHeaderRef.current;
    if (!el || typeof window === "undefined") return;

    const updateHeight = () => {
      document.documentElement.style.setProperty(
        "--sticky-header-height",
        `${el.offsetHeight}px`
      );
    };

    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [authLoading]);

  useEffect(() => {
    setAvatarError(false);
  }, [activeUser?.image]);

  useEffect(() => {
    if (isEditProfileOpen) {
      setProfileNameInput(activeUser?.name || "");
      setProfileImagePreview(activeUser?.image || null);
      setProfileImageFile(null);
      setIsPhotoRemoved(false);
      setProfileError(null);
    }
  }, [isEditProfileOpen]);

  // Section expansion states (initially 5 items, Show More / Show Less)
  const [isListsExpanded, setIsListsExpanded] = useState(false);
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [isPinnedExpanded, setIsPinnedExpanded] = useState(false);

  useEffect(() => {
    setIsListsExpanded(false);
    setIsNotesExpanded(false);
    setIsPinnedExpanded(false);
  }, [activeTab, searchQuery, selectedTag, listSubTab]);

  // Real-time ticker to transition upcoming reminders to overdue dynamically as time passes
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentTime(Date.now());
    }, 0);
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 10000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  // Convex mutations
  const createItem = useMutation(api.items.create);
  const generateUploadUrl = useMutation(api.items.generateUploadUrl);
  const updateProfileMutation = useMutation(api.users.updateProfile);
  const deleteMultipleItems = useMutation(api.items.deleteMultipleItems);

  // Multi-select batch deletion state for Notes, Lists, and Pinned items
  const [selectSection, setSelectSection] = useState<"pinned" | "lists" | "notes" | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [isConfirmBatchDeleteOpen, setIsConfirmBatchDeleteOpen] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  // Reset multi-select when activeTab, listSubTab, search, or tag changes
  useEffect(() => {
    setSelectSection(null);
    setSelectedItemIds(new Set());
  }, [activeTab, listSubTab, searchQuery, selectedTag]);

  const handleToggleSelectId = (itemId: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const handleToggleSelectAllSection = (itemsToSelect: Array<{ _id: string }>) => {
    const allIds = itemsToSelect.map((i) => i._id);
    const isAll = allIds.length > 0 && allIds.every((id) => selectedItemIds.has(id));
    if (isAll) {
      setSelectedItemIds(new Set());
    } else {
      setSelectedItemIds(new Set(allIds));
    }
  };

  const handleConfirmBatchDelete = async () => {
    if (selectedItemIds.size === 0 || isBatchDeleting) return;
    setIsBatchDeleting(true);
    try {
      const countToDelete = selectedItemIds.size;
      const res = await deleteMultipleItems({
        itemIds: Array.from(selectedItemIds) as Id<"items">[],
        userId: user?._id ? (user._id as Id<"users">) : undefined,
      });
      const actualCount = res?.deletedCount ?? countToDelete;
      toast.success(
        `${actualCount} item${actualCount === 1 ? "" : "s"} deleted`
      );
      setIsConfirmBatchDeleteOpen(false);
      setSelectSection(null);
      setSelectedItemIds(new Set());
    } catch (err: unknown) {
      const msg = formatDetailedError(err, "Batch Delete");
      toast.error(msg, { duration: 5000 });
    } finally {
      setIsBatchDeleting(false);
    }
  };

  // Authenticate user on mount
  useEffect(() => {
    async function checkAuth() {
      const currentUser = await getCurrentUserAction();
      if (!currentUser) {
        setIsMobileMoreOpen(false);
        setIsProfileImageViewerOpen(false);
        setIsEditProfileOpen(false);
        window.location.href = "/login";
      } else {
        setUser(currentUser);
        setIsMobileMoreOpen(false);
        setIsProfileImageViewerOpen(false);
        setIsEditProfileOpen(false);
      }
      setAuthLoading(false);
    }
    checkAuth();
  }, [router]);

  // Ensure all dialogs and modals start closed when user changes or session initializes
  useEffect(() => {
    setIsMobileMoreOpen(false);
    setIsProfileImageViewerOpen(false);
    setIsEditProfileOpen(false);
  }, [user?._id]);

  // Real-time items subscription for authenticated user
  const rawItems = useQuery(
    api.items.listByUser,
    user?._id ? { userId: user._id as Id<"users"> } : "skip"
  );

  // Teams subscription for authenticated user
  const myTeams = useQuery(
    api.teams.getMyTeams,
    user?._id ? { userId: user._id as Id<"users"> } : "skip"
  );

  // Filtered reminder counts for accurate real-time tab badge counts
  const reminderCounts = useQuery(
    api.items.getReminderCounts,
    user?._id
      ? {
        userId: user._id as Id<"users">,
        searchQuery: searchQuery || undefined,
        tag: selectedTag || undefined,
      }
      : "skip"
  );

  // Available tags extracted dynamically
  const availableTags = useMemo(() => {
    if (!rawItems) return [];
    const set = new Set<string>();
    rawItems.forEach((i) => i.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [rawItems]);

  // Filtered non-reminder items (notes & lists)
  const filteredNonReminders = useMemo(() => {
    if (!rawItems) return [];
    return rawItems.filter((item) => {
      if (item.type === "reminder") return false;
      if (activeTab !== "all" && item.type !== activeTab) return false;
      if (selectedTag && !item.tags.includes(selectedTag)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesContent = item.content.toLowerCase().includes(q);
        const matchesTag = item.tags.some((t) => t.toLowerCase().includes(q));
        const matchesChecklist = item.checklist?.some((ci) =>
          ci.text.toLowerCase().includes(q)
        );
        if (!matchesTitle && !matchesContent && !matchesTag && !matchesChecklist) {
          return false;
        }
      }

      // If activeTab is "all": show only active lists (hide completed lists, unless recently completed within 1.5s)
      if (activeTab === "all" && item.type === "list") {
        const isDone = isItemCompletedList(item);
        if (isDone && !recentlyCompletedListIds.has(item._id)) {
          return false;
        }
      }

      // If activeTab is "list": partition by listSubTab ("active" vs "completed")
      if (activeTab === "list") {
        const isDone = isItemCompletedList(item);
        if (listSubTab === "active") {
          if (isDone && !recentlyCompletedListIds.has(item._id)) {
            return false;
          }
        } else if (listSubTab === "completed") {
          if (!isDone) {
            return false;
          }
        }
      }

      return true;
    });
  }, [rawItems, activeTab, selectedTag, searchQuery, listSubTab, recentlyCompletedListIds, isItemCompletedList]);

  // Real-time filtered counts for main filter tabs
  const counts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tag = selectedTag;

    // Filtered teams count
    let teamsCount = 0;
    if (myTeams) {
      if (!q) {
        teamsCount = myTeams.length;
      } else {
        teamsCount = myTeams.filter((t) => {
          if (!t) return false;
          return (
            t.name.toLowerCase().includes(q) ||
            t.description?.toLowerCase().includes(q)
          );
        }).length;
      }
    }

    if (!rawItems) {
      return {
        all: 0,
        note: 0,
        reminder: 0,
        list: 0,
        activeList: 0,
        completedList: 0,
        teams: teamsCount,
      };
    }

    const itemMatches = (item: (typeof rawItems)[number]) => {
      if (tag && !item.tags.includes(tag)) return false;
      if (!q) return true;
      const matchesTitle = item.title.toLowerCase().includes(q);
      const matchesContent = item.content.toLowerCase().includes(q);
      const matchesTag = item.tags.some((t) => t.toLowerCase().includes(q));
      const matchesChecklist = item.checklist?.some((ci) =>
        ci.text.toLowerCase().includes(q)
      );
      return matchesTitle || matchesContent || matchesTag || matchesChecklist;
    };

    const notesCount = rawItems.filter((i) => i.type === "note" && itemMatches(i)).length;
    const listsCount = rawItems.filter((i) => i.type === "list" && itemMatches(i)).length;
    const activeListsCount = rawItems.filter(
      (i) => i.type === "list" && itemMatches(i) && !isItemCompletedList(i)
    ).length;
    const completedListsCount = rawItems.filter(
      (i) => i.type === "list" && itemMatches(i) && isItemCompletedList(i)
    ).length;
    const remindersCount =
      reminderCounts !== undefined
        ? reminderCounts.total
        : rawItems.filter((i) => i.type === "reminder" && itemMatches(i)).length;

    const allCount = notesCount + listsCount + remindersCount;

    return {
      all: allCount,
      note: notesCount,
      reminder: remindersCount,
      list: listsCount,
      activeList: activeListsCount,
      completedList: completedListsCount,
      teams: teamsCount,
    };
  }, [rawItems, myTeams, searchQuery, selectedTag, reminderCounts, isItemCompletedList]);

  // Pinned non-reminders (notes & lists)
  const pinnedNonReminders = useMemo(
    () => filteredNonNonReminders(filteredNonReminders, true),
    [filteredNonReminders]
  );

  // Regular non-reminders (notes & lists)
  const regularNonReminders = useMemo(
    () => filteredNonNonReminders(filteredNonReminders, false),
    [filteredNonReminders]
  );

  // Non-reminder lists (regular)
  const regularLists = useMemo(
    () => regularNonReminders.filter((i) => i.type === "list"),
    [regularNonReminders]
  );

  // Non-reminder notes (regular)
  const regularNotes = useMemo(
    () => regularNonReminders.filter((i) => i.type === "note"),
    [regularNonReminders]
  );

  function filteredNonNonReminders(items: ItemRecord[], isPinned: boolean) {
    return items.filter((i) => i.isPinned === isPinned);
  }

  // Save new item handler (supports single item or multiple reminders batch)
  const handleSaveItem = async (data: StructuredItemData | StructuredItemData[]) => {
    if (!user) return;

    const itemsToSave: StructuredItemData[] = Array.isArray(data)
      ? data
      : data.items && data.items.length > 1
        ? data.items
        : [data];

    let audioStorageId: Id<"_storage"> | undefined;

    // Upload audio blob to Convex Storage once if present
    const firstAudioBlob =
      (Array.isArray(data) ? data[0]?.audioBlob : data.audioBlob) ||
      itemsToSave[0]?.audioBlob;

    if (firstAudioBlob) {
      try {
        const postUrl = await generateUploadUrl();
        const result = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": firstAudioBlob.type },
          body: firstAudioBlob,
        });
        if (!result.ok) {
          throw new Error(`HTTP ${result.status} (${result.statusText || "Upload failed"})`);
        }
        const json = await result.json();
        audioStorageId = json.storageId as Id<"_storage">;
      } catch (err: unknown) {
        const uploadMsg = formatDetailedError(err, "Audio Upload");
        console.error("Audio file upload failed:", uploadMsg, err);
        toast.error(`${uploadMsg} — item will be saved without audio`, { duration: 5000 });
      }
    }

    // Save each item individually into Convex
    for (const item of itemsToSave) {
      await createItem({
        userId: user._id as Id<"users">,
        type: item.type,
        title: item.title,
        content: item.content,
        dueDate: item.dueDate ?? undefined,
        isDaily: item.isDaily,
        recurrenceMode: item.recurrenceMode,
        recurrenceDays: item.recurrenceDays,
        checklist: item.checklist,
        tags: item.tags || [],
        audioStorageId,
        audioDuration: item.audioDuration,
        teamId: item.teamId ?? undefined,
        creatorName: user.name || "Member",
      });
    }

    if (itemsToSave.length > 1) {
      toast.success(`Created ${itemsToSave.length} reminders! ⏰`);
    } else {
      const isTeam = Boolean(itemsToSave[0]?.teamId);
      const type = itemsToSave[0]?.type || "item";
      toast.success(
        isTeam
          ? `Saved as Team ${type.charAt(0).toUpperCase() + type.slice(1)}! 👥`
          : `Saved as ${type.charAt(0).toUpperCase() + type.slice(1)}!`
      );
    }
  };

  const handleLogout = async () => {
    setIsLogoutDialogOpen(false);
    setIsMobileMoreOpen(false);
    setIsProfileImageViewerOpen(false);
    setIsEditProfileOpen(false);
    await logoutAction();
    toast.success("Signed out successfully");
    window.location.href = "/login";
  };

  const handleProfileFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WebP)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image file must be smaller than 5MB");
      return;
    }

    setProfileImageFile(file);
    setIsPhotoRemoved(false);
    const objectUrl = URL.createObjectURL(file);
    setProfileImagePreview(objectUrl);
    setProfileError(null);
  };

  const handleRemovePhoto = () => {
    setProfileImageFile(null);
    setProfileImagePreview(null);
    setIsPhotoRemoved(true);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser?._id) return;

    const trimmed = profileNameInput.trim();
    if (trimmed.length < 2) {
      setProfileError("Name must be at least 2 characters.");
      return;
    }
    if (trimmed.length > 50) {
      setProfileError("Name cannot exceed 50 characters.");
      return;
    }

    setIsSavingProfile(true);
    setProfileError(null);

    try {
      let imageStorageId: Id<"_storage"> | undefined = undefined;
      let finalImageUrl: string | undefined = undefined;

      if (profileImageFile) {
        const postUrl = await generateUploadUrl();
        const res = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": profileImageFile.type },
          body: profileImageFile,
        });
        const json = await res.json();
        imageStorageId = json.storageId as Id<"_storage">;
      } else if (isPhotoRemoved) {
        finalImageUrl = "";
      }

      const updated = await updateProfileMutation({
        userId: activeUser._id as Id<"users">,
        name: trimmed,
        imageStorageId,
        image: isPhotoRemoved ? "" : finalImageUrl,
        removeImage: isPhotoRemoved,
      });

      setUser((prev) =>
        prev
          ? {
            ...prev,
            name: trimmed,
            image: isPhotoRemoved ? undefined : (updated?.image ?? undefined),
          }
          : prev
      );

      toast.success(
        isPhotoRemoved
          ? "Profile picture removed! ✨"
          : "Profile updated successfully! ✨"
      );
      setIsEditProfileOpen(false);
    } catch (err: unknown) {
      const msg = formatDetailedError(err, "Update Profile");
      setProfileError(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const userInitial =
    activeUser?.name
      ?.trim()
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ||
    activeUser?.email?.charAt(0).toUpperCase() ||
    "U";

  // Dynamic search placeholder synchronized with active category tab and team context
  const [teamContextState, setTeamContextState] = useState<{
    teamName: string | null;
    subTab: string;
  }>({ teamName: null, subTab: "reminders" });

  const searchPlaceholder = useMemo(() => {
    if (activeTab === "reminder") return "Search personal reminders...";
    if (activeTab === "note") return "Search notes...";
    if (activeTab === "list") return "Search lists...";
    if (activeTab === "teams") {
      if (teamContextState.teamName) {
        if (teamContextState.subTab === "reminders") {
          return `Search ${teamContextState.teamName} reminders...`;
        }
        if (teamContextState.subTab === "members") {
          return "Search team members...";
        }
      }
      return "Search teams...";
    }
    return "Search all personal items...";
  }, [activeTab, teamContextState]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex items-center gap-3 text-zinc-500">
          <svg className="h-5 w-5 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-sm font-medium">Loading your dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-28 md:pb-20 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
      {/* Background Reminder Alert Engine */}
      {user?._id && <NotificationWatcher userId={user._id as Id<"users">} />}

      {/* Fixed Top Header + Capture Bar */}
      <div ref={stickyHeaderRef} className="sticky top-0 z-40">
        {/* Mobile Header (Brand + Profile Dropdown + Search) */}
        <MobileHeader
          userName={activeUser?.name}
          userImage={activeUser?.image}
          userInitial={userInitial}
          avatarError={avatarError}
          onAvatarError={() => setAvatarError(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            activeTab === "teams" ? searchPlaceholder : "Search reminders, lists or notes..."
          }
          onEditProfile={() => setIsEditProfileOpen(true)}
          onSelectTeams={() => setActiveTab("teams")}
          onLogout={() => setIsLogoutDialogOpen(true)}
        />

        {/* Top Navbar (Desktop Web Header) */}
        <header className="hidden md:block relative z-50 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/80">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1d7a8f] dark:bg-[#1d7a8f]/25 dark:text-[#5fb8cc] dark:border dark:border-[#1d7a8f]/35 text-white shadow-2xs">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z" />
                </svg>
              </div>
              <div>
                <span className="text-base font-extrabold tracking-tight">
                  Voice<span className="text-[#1d7a8f] dark:text-[#5fb8cc]">Reminder</span>
                </span>
              </div>
            </div>

            {/* User profile picture & actions */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <ThemeToggle className="hidden md:inline-flex" />

              {/* Desktop: Account details button (Teams, Profile, Settings) */}
              {activeUser && (
                <button
                  type="button"
                  onClick={() => setIsMobileMoreOpen(true)}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-100/70 hover:bg-zinc-200/80 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer shadow-2xs"
                  title="Account Settings & Teams"
                >
                  <Users className="h-3.5 w-3.5 text-[#1d7a8f] dark:text-[#5fb8cc]" />
                  <span>Account</span>
                </button>
              )}

              {/* Desktop: Sign out button */}
              {activeUser && (
                <button
                  type="button"
                  onClick={() => setIsLogoutDialogOpen(true)}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-rose-200/60 dark:border-rose-500/20 bg-rose-50/50 hover:bg-rose-100/60 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-700/85 dark:text-rose-300/85 transition-colors cursor-pointer shadow-2xs"
                  title="Sign out of your account"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              )}

              {/* Header: Profile picture only. When clicked, display full profile image only */}
              {activeUser && (
                <button
                  type="button"
                  onClick={() => setIsProfileImageViewerOpen(true)}
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-[#1d7a8f]/50 hover:ring-[#1d7a8f] overflow-hidden bg-white dark:bg-[#12131f] shadow-xs hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  aria-label="View Profile Photo"
                  title="View Profile Photo"
                >
                  {activeUser.image && !avatarError ? (
                    <img
                      src={activeUser.image}
                      alt={activeUser.name || "User avatar"}
                      className="h-full w-full rounded-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#1d7a8f] text-white font-extrabold text-xs select-none">
                      {userInitial}
                    </div>
                  )}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Fixed Smart Capture Bar (Mic + Text) */}
        <div className="relative z-30 bg-zinc-50/95 dark:bg-[#0b0a17]/95 backdrop-blur-md border-b border-zinc-200/60 dark:border-white/[0.06]">
          <div className="mx-auto max-w-5xl px-3 sm:px-6 pt-2.5 pb-2">
            <SmartCaptureBar onSaveItem={handleSaveItem} userId={user?._id as Id<"users">} />
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="mx-auto max-w-5xl px-3 sm:px-6 pt-4 sm:pt-6 space-y-6 sm:space-y-8">
        {/* Filter & Search Bar (Desktop; mobile uses header search & bottom tabs) */}
        <section className="hidden md:block">
          <FilterBar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            counts={counts}
            availableTags={availableTags}
            selectedTag={selectedTag}
            onTagSelect={setSelectedTag}
            searchPlaceholder={searchPlaceholder}
          />
        </section>

        {/* Loading state for items */}
        {rawItems === undefined ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs animate-pulse dark:border-zinc-800 dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : activeTab === "teams" ? (
          /* Dedicated Teams Section */
          user?._id ? (
            <TeamsSection
              user={user}
              currentTime={currentTime}
              onEditItem={setEditingItem}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onTeamStateChange={setTeamContextState}
              targetReminderId={targetReminderId}
              targetTeamId={targetTeamId}
              onTargetHandled={() => {
                setTargetReminderId(null);
                setTargetTeamId(null);
              }}
            />
          ) : null
        ) : activeTab === "reminder" ? (
          /* Dedicated Tab-Based Smart Reminder Dashboard */
          user?._id ? (
            <TabBasedReminderDashboard
              userId={user._id as Id<"users">}
              currentTime={currentTime}
              searchQuery={searchQuery}
              selectedTag={selectedTag}
              onEdit={setEditingItem}
              onClearSearch={() => setSearchQuery("")}
              targetReminderId={targetReminderId}
              onTargetHandled={() => setTargetReminderId(null)}
            />
          ) : null
        ) : activeTab === "all" ? (
          /* Clean Unified Home Overview Feed */
          user?._id ? (
            <HomeOverview
              userId={user._id as Id<"users">}
              rawItems={rawItems as ItemRecord[]}
              myTeams={myTeams as HomeTeamSummary[] | undefined}
              currentTime={currentTime}
              searchQuery={searchQuery}
              selectedTag={selectedTag}
              onEditItem={setEditingItem}
              onNavigateToItem={(item) => {
                setTargetReminderId(item._id);
                if (item.type === "reminder") {
                  setActiveTab("reminder");
                } else if (item.type === "list") {
                  setListSubTab(isItemCompletedList(item) ? "completed" : "active");
                  setActiveTab("list");
                } else {
                  setActiveTab("note");
                }
              }}
              onOpenTeamReminder={(teamId, reminderId) => {
                setTargetTeamId(teamId);
                setTargetReminderId(reminderId ?? null);
                setActiveTab("teams");
              }}
              onClearSearch={() => {
                setSearchQuery("");
                setSelectedTag(null);
              }}
            />
          ) : null
        ) : (
          /* Multi-type Dashboard Grid (Note / List) */
          <div className="space-y-6 sm:space-y-8">
            {/* Dedicated Sub-tabs for Lists View (Active / Completed) — sticky below header */}
            {activeTab === "list" && (
              <div
                className="sticky z-20 -mx-1 px-1 py-2 bg-zinc-50/95 dark:bg-zinc-950/95 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 border-b border-zinc-200/80 dark:border-zinc-800/80"
                style={{ top: "var(--sticky-header-height, 136px)" }}
              >
                <div className="grid grid-cols-2 gap-1 rounded-2xl border border-zinc-200/75 dark:border-white/[0.07] bg-zinc-100/80 p-1 dark:bg-[#141521] backdrop-blur-xs w-full sm:w-auto sm:min-w-[280px]">
                  {/* Active Sub-tab */}
                  <button
                    type="button"
                    onClick={() => setListSubTab("active")}
                    className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer select-none ${listSubTab === "active"
                      ? "bg-[#1d7a8f]/14 text-[#1d7a8f] border-[#1d7a8f]/40 dark:bg-[#1d7a8f]/20 dark:text-[#5fb8cc] dark:border-[#1d7a8f]/35"
                      : "border-transparent text-zinc-600 hover:text-zinc-900 hover:bg-white/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.04]"
                      }`}
                  >
                    <span>📋</span>
                    <span>Active</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold font-mono transition-colors ${listSubTab === "active"
                        ? "bg-[#1d7a8f]/20 text-[#1d7a8f] dark:bg-[#1d7a8f]/30 dark:text-[#5fb8cc]"
                        : "bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                    >
                      {counts.activeList}
                    </span>
                  </button>

                  {/* Completed Sub-tab */}
                  <button
                    type="button"
                    onClick={() => setListSubTab("completed")}
                    className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer select-none ${listSubTab === "completed"
                      ? "bg-emerald-500/14 text-emerald-900 border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-400/25"
                      : "border-transparent text-zinc-600 hover:text-zinc-900 hover:bg-white/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.04]"
                      }`}
                  >
                    <span>✓</span>
                    <span>Completed</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold font-mono transition-colors ${listSubTab === "completed"
                        ? "bg-emerald-500/20 text-emerald-900 dark:bg-emerald-400/20 dark:text-emerald-100"
                        : "bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                    >
                      {counts.completedList}
                    </span>
                  </button>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {listSubTab === "active"
                    ? "Lists with pending items"
                    : "Lists where all checklist items are completed"}
                </p>
              </div>
            )}

            {/* Pinned Non-Reminder Items (Notes & Lists) - 5 by default with Show More / Show Less */}
            {pinnedNonReminders.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                    📌 Pinned Items ({pinnedNonReminders.length})
                  </h2>

                  <Button
                    type="button"
                    variant={selectSection === "pinned" ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => {
                      if (selectSection === "pinned") {
                        setSelectSection(null);
                        setSelectedItemIds(new Set());
                      } else {
                        setSelectSection("pinned");
                        setSelectedItemIds(new Set());
                      }
                    }}
                    className={`h-7 px-2.5 text-xs font-semibold rounded-lg cursor-pointer transition-all ${selectSection === "pinned"
                      ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                      }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5 mr-1" />
                    <span>{selectSection === "pinned" ? "Cancel" : "Select"}</span>
                  </Button>
                </div>

                {selectSection === "pinned" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/90 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50/80 via-white to-indigo-50/80 dark:from-indigo-950/40 dark:via-[#161726] dark:to-indigo-950/40 p-2.5 shadow-sm animate-in fade-in">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectAllSection(pinnedNonReminders)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-200 underline cursor-pointer"
                      >
                        {pinnedNonReminders.every((i) => selectedItemIds.has(i._id))
                          ? "Deselect All"
                          : `Select All (${pinnedNonReminders.length})`}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={selectedItemIds.size === 0 || isBatchDeleting}
                        onClick={() => setIsConfirmBatchDeleteOpen(true)}
                        className="h-8 px-3 text-xs font-semibold rounded-lg shadow-xs cursor-pointer bg-rose-700/85 hover:bg-rose-700 dark:bg-rose-600/55 dark:hover:bg-rose-600/75 text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                        <span>Delete ({selectedItemIds.size})</span>
                      </Button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(isPinnedExpanded
                    ? pinnedNonReminders
                    : pinnedNonReminders.slice(0, 5)
                  ).map((item) => (
                    <ItemCard
                      key={item._id}
                      item={item as ItemRecord}
                      currentUserId={user?._id}
                      onEdit={setEditingItem}
                      isHighlighted={targetReminderId === item._id}
                      onListCompleted={handleListCompleted}
                      isSelectionMode={selectSection === "pinned"}
                      isSelected={selectedItemIds.has(item._id)}
                      onToggleSelect={handleToggleSelectId}
                    />
                  ))}
                </div>

                {/* If more than 5 pinned items exist */}
                {pinnedNonReminders.length > 5 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPinnedExpanded(!isPinnedExpanded)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#161726] px-4 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-zinc-50 dark:hover:bg-[#1e1f32] shadow-2xs transition-all cursor-pointer"
                    >
                      {isPinnedExpanded ? (
                        <>
                          <span>Show Less</span>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Show More... ({pinnedNonReminders.length - 5} remaining)</span>
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Lists Section: Initially display 5 lists. If > 5 lists exist, display Show More... / Show Less */}
            {regularLists.length > 0 && activeTab === "list" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#1d7a8f]/85 dark:text-[#5fb8cc]/85 flex items-center gap-1.5">
                    <span>
                      {activeTab === "list" && listSubTab === "completed"
                        ? `✓ Completed Lists (${regularLists.length})`
                        : `📋 Lists (${regularLists.length})`}
                    </span>
                  </h2>

                  <Button
                    type="button"
                    variant={selectSection === "lists" ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => {
                      if (selectSection === "lists") {
                        setSelectSection(null);
                        setSelectedItemIds(new Set());
                      } else {
                        setSelectSection("lists");
                        setSelectedItemIds(new Set());
                      }
                    }}
                    className={`h-7 px-2.5 text-xs font-semibold rounded-lg cursor-pointer transition-all ${selectSection === "lists"
                      ? "bg-[#1d7a8f]/15 text-[#1d7a8f] dark:bg-[#1d7a8f]/25 dark:text-[#5fb8cc] border-[#1d7a8f]/40 dark:border-[#1d7a8f]/40"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                      }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5 mr-1" />
                    <span>{selectSection === "lists" ? "Cancel" : "Select"}</span>
                  </Button>
                </div>

                {selectSection === "lists" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1d7a8f]/35 dark:border-[#1d7a8f]/30 bg-gradient-to-r from-[#1d7a8f]/10 via-white to-[#1d7a8f]/10 dark:from-[#1d7a8f]/20 dark:via-[#161726] dark:to-[#1d7a8f]/20 p-2.5 shadow-sm animate-in fade-in">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectAllSection(regularLists)}
                        className="text-xs font-semibold text-[#1d7a8f] hover:text-[#18687a] dark:text-[#5fb8cc] dark:hover:text-[#7ecce0] underline cursor-pointer"
                      >
                        {regularLists.every((i) => selectedItemIds.has(i._id))
                          ? "Deselect All"
                          : `Select All (${regularLists.length})`}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={selectedItemIds.size === 0 || isBatchDeleting}
                        onClick={() => setIsConfirmBatchDeleteOpen(true)}
                        className="h-8 px-3 text-xs font-semibold rounded-lg shadow-xs cursor-pointer bg-rose-700/85 hover:bg-rose-700 dark:bg-rose-600/55 dark:hover:bg-rose-600/75 text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                        <span>Delete ({selectedItemIds.size})</span>
                      </Button>
                    </div>
                  </div>
                )}

                {/* Display 5 lists initially, or all lists when expanded */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(isListsExpanded
                    ? regularLists
                    : regularLists.slice(0, 5)
                  ).map((item) => (
                    <ItemCard
                      key={item._id}
                      item={item as ItemRecord}
                      currentUserId={user?._id}
                      onEdit={setEditingItem}
                      isHighlighted={targetReminderId === item._id}
                      onListCompleted={handleListCompleted}
                      isSelectionMode={selectSection === "lists"}
                      isSelected={selectedItemIds.has(item._id)}
                      onToggleSelect={handleToggleSelectId}
                    />
                  ))}
                </div>

                {/* If more than 5 lists exist */}
                {regularLists.length > 5 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setIsListsExpanded(!isListsExpanded)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#161726] px-4 py-2 text-xs font-semibold text-[#1d7a8f] dark:text-[#5fb8cc] hover:bg-zinc-50 dark:hover:bg-[#1e1f32] shadow-2xs transition-all cursor-pointer"
                    >
                      {isListsExpanded ? (
                        <>
                          <span>Show Less</span>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Show More... ({regularLists.length - 5} remaining)</span>
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Notes Section: Initially display 5 notes. If > 5 notes exist, display Show More... / Show Less */}
            {regularNotes.length > 0 && activeTab === "note" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-sky-700/75 dark:text-sky-300/75 flex items-center gap-1.5">
                    <span>📝 Notes ({regularNotes.length})</span>
                  </h2>

                  <Button
                    type="button"
                    variant={selectSection === "notes" ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => {
                      if (selectSection === "notes") {
                        setSelectSection(null);
                        setSelectedItemIds(new Set());
                      } else {
                        setSelectSection("notes");
                        setSelectedItemIds(new Set());
                      }
                    }}
                    className={`h-7 px-2.5 text-xs font-semibold rounded-lg cursor-pointer transition-all ${selectSection === "notes"
                      ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-700"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                      }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5 mr-1" />
                    <span>{selectSection === "notes" ? "Cancel" : "Select"}</span>
                  </Button>
                </div>

                {selectSection === "notes" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/90 dark:border-sky-900/60 bg-gradient-to-r from-sky-50/80 via-white to-sky-50/80 dark:from-sky-950/40 dark:via-[#161726] dark:to-sky-950/40 p-2.5 shadow-sm animate-in fade-in">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectAllSection(regularNotes)}
                        className="text-xs font-semibold text-sky-600 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-200 underline cursor-pointer"
                      >
                        {regularNotes.every((i) => selectedItemIds.has(i._id))
                          ? "Deselect All"
                          : `Select All (${regularNotes.length})`}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={selectedItemIds.size === 0 || isBatchDeleting}
                        onClick={() => setIsConfirmBatchDeleteOpen(true)}
                        className="h-8 px-3 text-xs font-semibold rounded-lg shadow-xs cursor-pointer bg-rose-700/85 hover:bg-rose-700 dark:bg-rose-600/55 dark:hover:bg-rose-600/75 text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                        <span>Delete ({selectedItemIds.size})</span>
                      </Button>
                    </div>
                  </div>
                )}

                {/* Display 5 notes initially, or all notes when expanded */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(isNotesExpanded
                    ? regularNotes
                    : regularNotes.slice(0, 5)
                  ).map((item) => (
                    <ItemCard
                      key={item._id}
                      item={item as ItemRecord}
                      currentUserId={user?._id}
                      onEdit={setEditingItem}
                      isHighlighted={targetReminderId === item._id}
                      onListCompleted={handleListCompleted}
                      isSelectionMode={selectSection === "notes"}
                      isSelected={selectedItemIds.has(item._id)}
                      onToggleSelect={handleToggleSelectId}
                    />
                  ))}
                </div>

                {/* If more than 5 notes exist */}
                {regularNotes.length > 5 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setIsNotesExpanded(!isNotesExpanded)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#161726] px-4 py-2 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-zinc-50 dark:hover:bg-[#1e1f32] shadow-2xs transition-all cursor-pointer"
                    >
                      {isNotesExpanded ? (
                        <>
                          <span>Show Less</span>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Show More... ({regularNotes.length - 5} remaining)</span>
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Empty State when no notes or lists match in active view */}
            {filteredNonReminders.length === 0 && (activeTab === "note" || activeTab === "list") && (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-800">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 text-2xl">
                  {activeTab === "note" ? "📝" : listSubTab === "completed" ? "✓" : "📋"}
                </div>
                <h3 className="mt-4 text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {searchQuery || selectedTag
                    ? `No ${activeTab === "list" && listSubTab === "completed" ? "completed lists" : activeTab + "s"} match your filter`
                    : activeTab === "list"
                      ? listSubTab === "completed"
                        ? "No completed lists yet"
                        : counts.completedList > 0
                          ? "All lists completed! 🎉"
                          : "No active lists yet"
                      : "No notes yet"}
                </h3>
                <p className="mt-1 text-xs text-zinc-500 max-w-sm">
                  {searchQuery || selectedTag
                    ? "Try adjusting your search terms or clearing selected tags."
                    : activeTab === "list"
                      ? listSubTab === "completed"
                        ? "When all checklist items in a list are finished, it will appear here."
                        : counts.completedList > 0
                          ? "Great job! All your checklist items are finished. Check the Completed tab to review them."
                          : "Click the microphone button above to record your voice or type text to create a list."
                      : "Click the microphone button above to record your voice or type text to create a note."}
                </p>
                {(searchQuery || selectedTag) && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedTag(null);
                    }}
                    className="mt-4 gap-1.5 text-xs rounded-xl cursor-pointer"
                  >
                    Clear Filter
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (md:hidden) */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* Edit Item Modal */}
      <EditItemDialog
        item={editingItem}
        userId={user?._id as Id<"users">}
        onClose={() => setEditingItem(null)}
      />

      {/* Account Dialog (Mobile & Desktop) */}
      <Dialog open={isMobileMoreOpen} onOpenChange={setIsMobileMoreOpen}>
        <DialogContent >
          <DialogHeader className="pb-4 text-left">
            <DialogTitle className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Account
            </DialogTitle>
            <DialogDescription className="sr-only">
              Manage your profile, teams, appearance, and session
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            {/* Profile Section */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1d7a8f]/10 via-[#1d7a8f]/15 to-[#1d7a8f]/8 dark:from-[#1d7a8f]/20 dark:via-[#1d7a8f]/15 dark:to-[#1d7a8f]/10 border border-[#1d7a8f]/25 dark:border-[#1d7a8f]/30 p-4 shadow-xs">
              {/* Decorative soft glow swoosh */}
              <div className="pointer-events-none absolute -right-6 -top-8 h-32 w-32 rounded-full bg-[#1d7a8f]/20 dark:bg-[#1d7a8f]/15 blur-xl" />

              <div className="relative flex items-center gap-3.5">
                {/* Circular Avatar */}
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full ring-2 ring-[#1d7a8f] bg-white dark:bg-[#1a1b2e] shadow-sm overflow-hidden">
                  {activeUser?.image && !avatarError ? (
                    <img
                      src={activeUser.image}
                      alt={activeUser.name || "User avatar"}
                      className="h-full w-full rounded-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#1d7a8f] text-xl font-black text-white select-none">
                      {userInitial}
                    </div>
                  )}
                </div>

                {/* Name, Email, and Edit Profile Button */}
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="truncate text-base font-extrabold text-zinc-900 dark:text-white leading-tight">
                    {activeUser?.name || "User"}
                  </h3>
                  <p className="truncate text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                    {activeUser?.email}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditProfileOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#1d7a8f]/40 dark:border-[#1d7a8f]/40 bg-[#1d7a8f]/15 dark:bg-[#1d7a8f]/25 px-3 py-1 text-[11px] font-bold text-[#1d7a8f] dark:text-[#5fb8cc] hover:bg-[#1d7a8f]/25 dark:hover:bg-[#1d7a8f]/35 active:scale-95 transition-all cursor-pointer shadow-2xs"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit Profile</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Account Dialog Options - ONLY THESE THREE: */}

            {/* 1. My Teams */}
            <button
              type="button"
              onClick={() => {
                setActiveTab("teams");
                setIsMobileMoreOpen(false);
              }}
              className="w-full flex items-center justify-between rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#161726] px-4 py-3.5 hover:bg-[#1d7a8f]/10 dark:hover:bg-[#1d1e30] hover:border-[#1d7a8f]/30 dark:hover:border-[#1d7a8f]/35 transition-all cursor-pointer shadow-2xs group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1d7a8f]/15 dark:bg-[#1d7a8f]/20 text-[#1d7a8f] dark:text-[#5fb8cc] group-hover:scale-105 transition-transform">
                  <Users className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  My Teams
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#1d7a8f]/15 dark:bg-[#1d7a8f]/20 px-2 text-xs font-extrabold text-[#1d7a8f] dark:text-[#5fb8cc]">
                  {counts.teams || 0}
                </span>
                <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>

            {/* 2. Appearance */}
            <div className="flex items-center justify-between rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-[#161726] px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Palette className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                    Appearance
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Light or dark mode
                  </p>
                </div>
              </div>
              <ThemeToggle variant="segmented" />
            </div>

            {/* 3. Sign out */}
            <div className="pt-1">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-rose-50 hover:bg-rose-100/90 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 border border-rose-200/60 dark:border-rose-900/40 py-3.5 text-sm font-bold text-rose-600 dark:text-rose-400 active:scale-[0.99] transition-all cursor-pointer shadow-2xs"
                  >
                    <LogOut className="h-4 w-4 stroke-[2.25]" />
                    <span>Sign out</span>
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Sign out?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to sign out of your account?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleLogout}
                      className="bg-rose-600 hover:bg-rose-700 text-white"
                    >
                      Yes, Sign out
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditProfileOpen} onOpenChange={setIsEditProfileOpen}>
        <DialogContent>
          <DialogHeader className="pb-3 text-left">
            <DialogTitle className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Edit Profile
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              Update your profile photo and display name.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 p-2.5 text-xs text-rose-600 dark:text-rose-400">
                {profileError}
              </div>
            )}

            {/* Profile Avatar Upload / Preview */}
            <div className="flex flex-col items-center justify-center gap-3 py-1">
              <div className="relative group">
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full ring-3 ring-[#1d7a8f]/80 p-0.5 bg-white dark:bg-[#1a1b2e] shadow-md overflow-hidden">
                  {profileImagePreview ? (
                    <img
                      src={profileImagePreview}
                      alt="Avatar preview"
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#1d7a8f] text-2xl font-black text-white select-none">
                      {userInitial}
                    </div>
                  )}
                </div>

                {/* Camera overlay button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#1d7a8f] text-white shadow-md hover:bg-[#18687a] active:scale-95 transition-all cursor-pointer ring-2 ring-white dark:ring-[#12131f]"
                  title="Upload new picture"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleProfileFileSelected}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-[#1d7a8f]/15 hover:bg-[#1d7a8f]/25 dark:bg-[#1d7a8f]/20 dark:hover:bg-[#1d7a8f]/30 px-3 py-1 text-xs font-semibold text-[#1d7a8f] dark:text-[#5fb8cc] transition-colors cursor-pointer"
                >
                  {profileImagePreview ? "Change Photo" : "Upload Photo"}
                </button>
                {profileImagePreview && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Name Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Display Name
              </label>
              <Input
                type="text"
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
                placeholder="Your name"
                maxLength={50}
                required
                className="rounded-xl border-zinc-300 dark:border-white/10 dark:bg-[#1a1b2e] focus-visible:border-[#1d7a8f] focus-visible:ring-[#1d7a8f]/20"
              />
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Between 2 and 50 characters.
              </p>
            </div>

            {/* Email (Read-Only) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Email Address
              </label>
              <Input
                type="email"
                value={activeUser?.email || ""}
                disabled
                className="rounded-xl border-zinc-200 bg-zinc-100/70 text-zinc-500 dark:border-white/5 dark:bg-white/[0.03] dark:text-zinc-400 cursor-not-allowed"
              />
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
                Email is tied to your account login and cannot be edited.
              </p>
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditProfileOpen(false)}
                disabled={isSavingProfile}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  isSavingProfile ||
                  (!isPhotoRemoved &&
                    !profileImageFile &&
                    profileNameInput.trim() === (activeUser?.name || ""))
                }
                className={`rounded-xl bg-[#1d7a8f] hover:bg-[#18687a] text-white shadow-xs transition-all ${!isPhotoRemoved &&
                  !profileImageFile &&
                  profileNameInput.trim() === (activeUser?.name || "")
                  ? "opacity-50 cursor-not-allowed"
                  : "cursor-pointer"
                  }`}
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Full Profile Image Viewer Dialog (Only displays full profile image, no settings or form) */}
      <Dialog open={isProfileImageViewerOpen} onOpenChange={setIsProfileImageViewerOpen}>
        <DialogContent>
          <DialogHeader className="items-center text-center">
            <DialogTitle className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Profile Photo
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {activeUser?.name || "User"}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 flex flex-col items-center justify-center">
            <div className="relative flex h-75 w-75 sm:h-60 sm:w-60 shrink-0 items-center justify-center rounded-full ring-4 ring-[#1d7a8f]/80 bg-white dark:bg-[#1a1b2e] shadow-xl overflow-hidden">
              {activeUser?.image && !avatarError ? (
                <img
                  src={activeUser.image}
                  alt={activeUser.name || "User profile"}
                  className="h-full w-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full bg-[#1d7a8f] text-6xl font-black text-white select-none">
                  {userInitial}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsProfileImageViewerOpen(false)}
                className="rounded-xl px-5 text-xs font-semibold"
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Logout Confirmation Dialog */}
      <AlertDialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to sign out of your account?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLogout}
              className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
            >
              Yes, Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Batch Delete Confirmation Dialog for Notes, Lists, and Pinned */}
      <AlertDialog open={isConfirmBatchDeleteOpen} onOpenChange={setIsConfirmBatchDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {selectedItemIds.size} selected item{selectedItemIds.size === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the {selectedItemIds.size} selected item{selectedItemIds.size === 1 ? "" : "s"}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBatchDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmBatchDelete}
              disabled={isBatchDeleting}
              className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
            >
              {isBatchDeleting ? "Deleting..." : `Yes, Delete ${selectedItemIds.size}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
