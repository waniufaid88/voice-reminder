"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { ItemRecord } from "./ItemCard";
import { RecurrenceSelector } from "./RecurrenceSelector";
import { DateTimePicker12h } from "./DateTimePicker12h";
import { Combobox } from "@/components/ui/combobox";
import { formatLocalDatetime, parseLocalDatetime } from "@/lib/date-utils";
import { parseNaturalReminder } from "@/lib/natural-date-parser";
import { itemSchema, ItemFormValues } from "@/lib/validations/item";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2 } from "lucide-react";
import { cleanChecklistItem } from "@/lib/checklist-cleaner";
import { formatDetailedError } from "@/lib/error-utils";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";

interface EditItemDialogProps {
  item: ItemRecord | null;
  userId?: Id<"users"> | null;
  onClose: () => void;
}

export function EditItemDialog({ item, userId, onClose }: EditItemDialogProps) {
  const updateItem = useMutation(api.items.update);
  const myTeams = useQuery(
    api.teams.getUserTeamsList,
    userId ? { userId } : "skip"
  );
  const [selectedTeamId, setSelectedTeamId] = useState<Id<"teams"> | "personal">("personal");
  const [newChecklistText, setNewChecklistText] = useState("");
  const [newTagInput, setNewTagInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      type: "note",
      title: "",
      content: "",
      dueDateString: "",
      isDaily: false,
      recurrenceMode: "once",
      recurrenceDays: [new Date().getDay()],
      checklist: [],
      tags: [],
    },
  });

  const {
    watch,
    getValues,
    setValue,
    reset,
    handleSubmit,
    formState: { isDirty },
  } = form;

  const currentType = watch("type");
  const currentTags = watch("tags") || [];
  const currentChecklist = watch("checklist") || [];
  const currentRecurrenceMode = (watch("recurrenceMode") as "once" | "daily" | "custom") || "once";
  const currentRecurrenceDays = watch("recurrenceDays") || [new Date().getDay()];

  const initialTeamId = item
    ? item.type === "reminder" && item.teamId
      ? item.teamId
      : "personal"
    : "personal";
  const isTeamChanged = selectedTeamId !== initialTeamId;
  const hasChanges = isDirty || isTeamChanged;

  useEffect(() => {
    if (item) {
      reset({
        type: item.type,
        title: item.title,
        content: item.content || "",
        dueDateString: formatLocalDatetime(item.dueDate),
        isDaily: Boolean(item.isDaily),
        recurrenceMode:
          item.recurrenceDays && item.recurrenceDays.length > 0 && item.recurrenceMode !== "daily"
            ? "custom"
            : item.recurrenceMode || (item.isDaily ? "daily" : "once"),
        recurrenceDays: item.recurrenceDays || [new Date().getDay()],
        checklist: item.checklist || [],
        tags: item.tags || [],
      });
      setSelectedTeamId(item.type === "reminder" && item.teamId ? item.teamId : "personal");
    }
  }, [item, reset]);

  if (!item) return null;

  const handleAddTag = () => {
    let tag = newTagInput.trim();
    if (!tag) return;
    if (!tag.startsWith("#")) tag = "#" + tag;
    if (!currentTags.includes(tag)) {
      setValue("tags", [...currentTags, tag], { shouldValidate: true, shouldDirty: true });
    }
    setNewTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setValue(
      "tags",
      currentTags.filter((t) => t !== tagToRemove),
      { shouldValidate: true, shouldDirty: true }
    );
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistText.trim()) return;
    const cleaned = cleanChecklistItem(newChecklistText.trim()) || newChecklistText.trim();
    setValue(
      "checklist",
      [
        ...currentChecklist,
        {
          id: Date.now().toString(),
          text: cleaned,
          completed: false,
        },
      ],
      { shouldValidate: true, shouldDirty: true }
    );
    setNewChecklistText("");
  };

  const handleRemoveChecklistItem = (id: string) => {
    setValue(
      "checklist",
      currentChecklist.filter((ci) => ci.id !== id),
      { shouldValidate: true, shouldDirty: true }
    );
  };

  const handleUpdateChecklistItem = (id: string, text: string) => {
    setValue(
      "checklist",
      currentChecklist.map((ci) => (ci.id === id ? { ...ci, text } : ci)),
      { shouldValidate: true, shouldDirty: true }
    );
  };

  const onSubmit = async (values: ItemFormValues) => {
    setIsSaving(true);
    try {
      const isReminder = values.type === "reminder";
      const dueDate =
        isReminder
          ? parseLocalDatetime(values.dueDateString)
          : undefined;

      const teamId =
        isReminder && selectedTeamId !== "personal"
          ? (selectedTeamId as Id<"teams">)
          : null;

      await updateItem({
        itemId: item._id,
        userId: userId ?? undefined,
        title: values.title.trim(),
        content: values.content.trim(),
        type: values.type,
        tags: values.tags,
        dueDate,
        isDaily: isReminder ? values.recurrenceMode === "daily" : undefined,
        recurrenceMode: isReminder ? (values.recurrenceMode || "once") : undefined,
        recurrenceDays:
          isReminder && values.recurrenceMode === "custom"
            ? values.recurrenceDays
            : undefined,
        checklist: values.type === "list" ? values.checklist : undefined,
        teamId,
      });

      toast.success("Item updated successfully!");
      onClose();
    } catch (err: unknown) {
      const msg = formatDetailedError(err, "Update Item");
      toast.error(msg, { duration: 5000 });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={onClose}>
      <DialogHeader>
        <div className="flex items-center justify-between">
          <DialogTitle>Edit Item</DialogTitle>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
          >
            ✕
          </button>
        </div>
      </DialogHeader>

      <Form {...form}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto overflow-x-hidden pr-1"
        >
          {/* Completion Notes (for team reminders) */}
          {item?.completionRecords && item.completionRecords.length > 0 && (
            <div className="space-y-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 p-3 border border-emerald-200/60 dark:border-emerald-800/30">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Completion History & Notes</span>
              </div>
              <div className="space-y-2">
                {item.completionRecords.map((record) => (
                  <div key={record.userId} className="text-xs space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {userId && String(record.userId) === String(userId)
                          ? "You"
                          : record.userName || "Teammate"}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        • {new Date(record.completedAt).toLocaleString()}
                      </span>
                    </div>
                    {record.reason ? (
                      <p className="text-zinc-600 dark:text-zinc-300 pl-2 border-l-2 border-emerald-500/50 text-[11px] italic bg-white/50 dark:bg-black/20 py-0.5 rounded-r">
                        &ldquo;{record.reason}&rdquo;
                      </p>
                    ) : (
                      <p className="text-zinc-400 text-[10px] pl-2 italic">
                        (No reason provided)
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Category Tabs: Locked to Reminder if assigned to a team */}
          {selectedTeamId !== "personal" ? (
            <div className="flex items-center gap-2 rounded-xl bg-[#1d7a8f]/10 dark:bg-[#1d7a8f]/18 border border-[#1d7a8f]/30 dark:border-[#1d7a8f]/25 px-3 py-2 text-xs font-semibold text-[#1d7a8f] dark:text-[#5fb8cc]">
              <span>⏰</span>
              <span>Category: Reminder (Teams only support reminders)</span>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                Category
              </label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={currentType === "note" ? "default" : "secondary"}
                  className={`flex-1 ${currentType === "note" ? "bg-sky-700/80 hover:bg-sky-700 dark:bg-sky-500/25 dark:text-sky-200 dark:border dark:border-sky-400/30 text-white" : ""}`}
                  onClick={() => {
                    setValue("type", "note", { shouldValidate: true, shouldDirty: true });
                    setSelectedTeamId("personal");
                  }}
                >
                  📝 Note
                </Button>
                <Button
                  type="button"
                  variant={currentType === "reminder" ? "default" : "secondary"}
                  className={`flex-1 ${currentType === "reminder" ? "bg-amber-700/80 hover:bg-amber-700 dark:bg-amber-500/25 dark:text-amber-200 dark:border dark:border-amber-400/30 text-white" : ""}`}
                  onClick={() => {
                    setValue("type", "reminder", { shouldValidate: true, shouldDirty: true });
                    if (!getValues("dueDateString")) {
                      const natural = parseNaturalReminder(
                        getValues("content") || getValues("title") || "",
                        new Date()
                      );
                      if (natural.dueDate) {
                        setValue("dueDateString", formatLocalDatetime(natural.dueDate), { shouldValidate: true, shouldDirty: true });
                        if (natural.recurrenceMode) {
                          setValue("recurrenceMode", natural.recurrenceMode, { shouldValidate: true, shouldDirty: true });
                          setValue("isDaily", natural.recurrenceMode === "daily", { shouldValidate: true, shouldDirty: true });
                        }
                        if (natural.recurrenceDays) {
                          setValue("recurrenceDays", natural.recurrenceDays, { shouldValidate: true, shouldDirty: true });
                        }
                      } else {
                        const defaultTime = formatLocalDatetime(Date.now());
                        setValue("dueDateString", defaultTime, { shouldValidate: true, shouldDirty: true });
                      }
                    }
                  }}
                >
                  ⏰ Reminder
                </Button>
                <Button
                  type="button"
                  variant={currentType === "list" ? "default" : "secondary"}
                  className={`flex-1 ${currentType === "list" ? "bg-emerald-700/80 hover:bg-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-200 dark:border dark:border-emerald-400/30 text-white" : ""}`}
                  onClick={() => {
                    setValue("type", "list", { shouldValidate: true, shouldDirty: true });
                    setSelectedTeamId("personal");
                  }}
                >
                  ✓ Checklist
                </Button>
              </div>
            </div>
          )}

          {/* Scope / Team Assignment: Only visible for reminders when user has teams */}
          {currentType === "reminder" && myTeams && myTeams.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Destination / Team
              </label>
              <Combobox
                value={selectedTeamId}
                onSelect={(val) => {
                  setSelectedTeamId(val as Id<"teams"> | "personal");
                  setValue("type", "reminder", { shouldValidate: true });
                }}
                options={[
                  {
                    value: "personal",
                    label: "Personal Reminder",
                    icon: <span className="text-sm">👤</span>,
                  },
                  ...myTeams
                    .filter((t): t is NonNullable<typeof t> => Boolean(t))
                    .map((team) => ({
                      value: team._id,
                      label: team.name,
                      icon: <span className="text-sm">👥</span>,
                    })),
                ]}
                placeholder="Select destination (Personal or Team)..."
                searchPlaceholder="Search personal or teams..."
                emptyText="No teams match your search."
              />
            </div>
          )}

          {/* Title Field with Zod Validation */}
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input placeholder="Item title..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Details / Content Field with Zod Validation */}
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel>Details / Content</FormLabel>
                  <span className="text-[11px] text-zinc-400">
                    {currentType === "list"
                      ? "Optional note for checklist"
                      : "Notes & details"}
                  </span>
                </div>
                <FormControl>
                  <Textarea
                    rows={4}
                    placeholder="Type your notes, thoughts, or details here..."
                    className="w-full text-xs font-normal leading-relaxed"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Reminder Due Date with Zod Validation */}
          {currentType === "reminder" && (
            <div className="space-y-3">
              <FormField
                control={form.control}
                name="dueDateString"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date & Time</FormLabel>
                    <FormControl>
                      <DateTimePicker12h
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Recurrence Frequency (Once, Daily, Custom Days) */}
              <RecurrenceSelector
                mode={currentRecurrenceMode}
                selectedDays={currentRecurrenceDays}
                onChangeMode={(mode) => {
                  setValue("recurrenceMode", mode, { shouldValidate: true, shouldDirty: true });
                  setValue("isDaily", mode === "daily", { shouldValidate: true, shouldDirty: true });
                }}
                onChangeDays={(days) => {
                  setValue("recurrenceDays", days, { shouldValidate: true, shouldDirty: true });
                }}
              />
            </div>
          )}

          {/* Checklist items */}
          {currentType === "list" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                Checklist Items
              </label>
              <div className="space-y-2">
                {currentChecklist.map((ci) => (
                  <div key={ci.id} className="flex items-center gap-2">
                    <Input
                      value={ci.text}
                      onChange={(e) =>
                        handleUpdateChecklistItem(ci.id, e.target.value)
                      }
                      className="flex-1 h-8"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveChecklistItem(ci.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <Input
                    placeholder="Add checklist item..."
                    value={newChecklistText}
                    onChange={(e) => setNewChecklistText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddChecklistItem();
                      }
                    }}
                    className="flex-1 h-8"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddChecklistItem}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Tags */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
              Tags
            </label>
            <div className="flex flex-wrap gap-1.5">
              {currentTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-rose-600"
                  >
                    ×
                  </button>
                </span>
              ))}
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  placeholder="#tag"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  className="h-7 w-20 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-2 text-xs text-zinc-800 focus:border-indigo-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !hasChanges}
              className={`rounded-xl transition-all ${
                !hasChanges ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              }`}
            >
              {isSaving ? "Saving..." : "Update Item"}
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </Dialog>
  );
}
