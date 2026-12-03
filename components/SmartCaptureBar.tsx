"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useQuery } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { Check, Keyboard, Loader2, Mic } from "lucide-react";

import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { WaveformVisualizer } from "./WaveformVisualizer";
import { ItemPreviewDialog, StructuredItemData } from "./ItemPreviewDialog";
import { Button } from "@/components/ui/button";
import { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { matchTeamDestination, cleanTeamDestinationText } from "@/lib/team-matcher";
import { formatDetailedError } from "@/lib/error-utils";

import {
  parseNaturalReminder,
  parseMultipleReminders,
  cleanReminderContent,
  generateSmartListInfo,
  generateSmartNoteInfo,
} from "@/lib/natural-date-parser";

const captureSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Please type a note, reminder, or task")
    .max(1000, "Text cannot exceed 1000 characters"),
});

type CaptureFormValues = z.infer<typeof captureSchema>;

interface SmartCaptureBarProps {
  onSaveItem: (data: StructuredItemData | StructuredItemData[]) => Promise<void>;
  userId?: Id<"users"> | null;
}

/**
 * Detects actual checklist/shopping intent.
 *
 * Important:
 * A comma or the word "and" alone does NOT mean a checklist.
 */
function isExplicitListRequest(text: string): boolean {
  const normalized = text.toLowerCase().trim();

  const explicitListPatterns = [
    /\b(?:make|create|prepare|write|show|pack|assemble|build)\s+(?:me\s+)?(?:a\s+)?(?:shopping\s+|grocery\s+|to[- ]?do\s+|packing\s+|travel\s+|camping\s+|emergency\s+)?(?:list|checklist|kit|pack|bag|box)\b/i,
    /\b(?:shopping|grocery|check|to[- ]?do|packing)\s+list\b/i,
    /\bchecklist\b/i,
    /\badd\s+.+\s+to\s+(?:my|the)\s+list\b/i,
    /\bput\s+.+\s+on\s+(?:my|the)\s+list\b/i,
    /\b(?:first[- ]?aid|emergency|travel|camping|baby|car|cleaning|repair)\s+(?:kit|pack|bag|essentials|supplies)\b/i,
    /\b(?:kit|pack|bag|box|set)\s+with\s+.+?(?:,|\band\b)/i,
    /\b(?:supplies|essentials|ingredients)\s*:/i,
  ];

  if (explicitListPatterns.some((pattern) => pattern.test(normalized))) {
    return true;
  }

  // Examples:
  // "I need to buy a laptop and mouse."
  // "I have to purchase milk and eggs."
  // "I want to get a new keyboard."
  const buyingIntentPattern =
    /\b(?:need|have|want|would like|should|must)\s+to\s+(?:buy|purchase|get|pick up|pack|prepare)\b/i;

  if (buyingIntentPattern.test(normalized)) {
    return true;
  }

  // Direct shopping commands:
  // "Buy milk and eggs."
  // "Purchase a laptop."
  // "Pick up bread and butter."
  const directBuyingPattern =
    /^\s*(?:please\s+)?(?:buy|purchase|pick up|get|pack)\s+.+/i;

  if (directBuyingPattern.test(normalized)) {
    return true;
  }

  // Multi-item comma enumeration without verbs, e.g. "a first-aid kit with bandages, cotton, antiseptic cream..."
  if (
    normalized.includes(",") &&
    /\b(?:kit|pack|supplies|essentials|items|ingredients)\b/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

export function SmartCaptureBar({ onSaveItem, userId }: SmartCaptureBarProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState("");
  const [previewData, setPreviewData] =
    useState<StructuredItemData | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Scalable user teams query for fast voice/text team destination matching
  const userTeams = useQuery(api.teams.getUserTeamsList, userId ? { userId } : "skip");

  const {
    register,
    handleSubmit,
    reset,
    watch,
  } = useForm<CaptureFormValues>({
    resolver: zodResolver(captureSchema),
    defaultValues: {
      text: "",
    },
  });

  const typedText = watch("text");

  const {
    isRecording,
    isPaused,
    formattedTime,
    error: recorderError,
    analyser,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
  } = useVoiceRecorder();

  // Listen for global custom event to trigger recording from mobile bottom nav or shortcuts
  useEffect(() => {
    const handleTriggerRecording = () => {
      if (!isRecording && !isProcessing) {
        startRecording();
      }
    };
    window.addEventListener("start-voice-recording", handleTriggerRecording);
    return () => {
      window.removeEventListener("start-voice-recording", handleTriggerRecording);
    };
  }, [isRecording, isProcessing, startRecording]);

  const buildMultiReminderData = (
    multi: NonNullable<ReturnType<typeof parseMultipleReminders>>,
    fullText: string,
    audioData?: {
      audioBlob: Blob;
      audioDuration: number;
      audioPreviewUrl?: string;
    },
    presetTeam?: {
      teamId?: Id<"teams">;
      teamName?: string;
      isTeamAmbiguous?: boolean;
      ambiguousTeams?: Array<{ id: string; name: string }>;
    }
  ): StructuredItemData => {
    const teamsList = userTeams?.map((t) => ({ id: t._id, name: t.name })) || [];
    const matchResult = presetTeam?.teamId || presetTeam?.isTeamAmbiguous
      ? null
      : matchTeamDestination(fullText, teamsList);
    const teamId = presetTeam?.teamId ?? (matchResult?.teamId ? (matchResult.teamId as Id<"teams">) : undefined);
    const teamName = presetTeam?.teamName ?? (matchResult?.teamName || undefined);
    const isTeamAmbiguous = presetTeam?.isTeamAmbiguous ?? (matchResult?.isAmbiguous || false);
    const ambiguousTeams = presetTeam?.ambiguousTeams ?? matchResult?.ambiguousTeams;

    const items: StructuredItemData[] = multi.map((m) => {
      const isDaily = m.recurrenceMode === "daily";
      const itemTitle = teamName ? cleanTeamDestinationText(m.title || "Reminder", teamName) : (m.title || "Reminder");
      return {
        type: "reminder",
        title: itemTitle,
        content: cleanReminderContent(
          itemTitle + (m.dueDateLocal ? ` scheduled for ${m.dueDateLocal}` : "")
        ),
        dueDate: m.dueDate,
        dueDateLocal: m.dueDateLocal,
        recurrenceMode: m.recurrenceMode || "once",
        recurrenceDays: m.recurrenceDays,
        isDaily,
        teamId,
        teamName,
        isTeamAmbiguous,
        ambiguousTeams,
        ...(audioData || {}),
        tags: audioData
          ? ["#reminder", "#voice"]
          : ["#reminder", isDaily ? "#daily" : "#task"],
      };
    });

    return {
      type: "reminder",
      title: items[0].title,
      content: cleanReminderContent(fullText),
      dueDate: items[0].dueDate,
      dueDateLocal: items[0].dueDateLocal,
      recurrenceMode: items[0].recurrenceMode,
      recurrenceDays: items[0].recurrenceDays,
      isDaily: items[0].isDaily,
      teamId,
      teamName,
      isTeamAmbiguous,
      ambiguousTeams,
      ...(audioData || {}),
      tags: audioData ? ["#reminder", "#voice"] : ["#reminder"],
      items,
    };
  };

  /**
   * Creates a preview using local parsing when the API fails.
   */
  const createFallbackPreview = (
    text: string,
    audioData?: {
      audioBlob: Blob;
      audioDuration: number;
      audioPreviewUrl?: string;
    }
  ): StructuredItemData => {
    const offset = new Date().getTimezoneOffset();

    // Multi-reminder detection runs first so timed multi-task inputs never get treated as a static list
    const multi = parseMultipleReminders(text, new Date(), offset);
    if (multi && multi.length > 1) {
      return buildMultiReminderData(multi, text, audioData);
    }

    const natural = parseNaturalReminder(
      text,
      new Date(),
      offset
    );

    // Reminder intent takes priority.
    if (natural.isReminder) {
      const teamsList = userTeams?.map((t) => ({ id: t._id, name: t.name })) || [];
      const matchResult = matchTeamDestination(text, teamsList);
      const teamId = matchResult.teamId ? (matchResult.teamId as Id<"teams">) : undefined;
      const teamName = matchResult.teamName || undefined;
      const isTeamAmbiguous = matchResult.isAmbiguous;
      const ambiguousTeams = matchResult.ambiguousTeams;

      const finalTitle = teamName ? cleanTeamDestinationText(natural.title, teamName) : natural.title;

      return {
        type: "reminder",
        title: finalTitle,
        content:
          cleanReminderContent(text) ||
          (audioData
            ? `Voice Reminder (${audioData.audioDuration}s)`
            : text),
        dueDate: natural.dueDate,
        dueDateLocal: natural.dueDateLocal,
        recurrenceMode: natural.recurrenceMode || "once",
        recurrenceDays: natural.recurrenceDays,
        isDaily: natural.recurrenceMode === "daily",
        teamId,
        teamName,
        isTeamAmbiguous,
        ambiguousTeams,
        ...(audioData || {}),
        tags: audioData
          ? ["#reminder", "#voice"]
          : ["#reminder"],
      };
    }

    // Only explicit shopping/checklist intent creates a list.
    // Notes and lists MUST remain personal - never have team functionality.
    if (isExplicitListRequest(text)) {
      const listInfo = generateSmartListInfo(text);

      return {
        type: "list",
        title: listInfo.title,
        content: listInfo.content,
        checklist: listInfo.checklist,
        teamId: undefined,
        teamName: undefined,
        isTeamAmbiguous: false,
        ambiguousTeams: undefined,
        ...(audioData || {}),
        tags: audioData
          ? ["#list", "#voice"]
          : ["#list"],
      };
    }

    // Everything else remains a personal note.
    const noteInfo = generateSmartNoteInfo(text);

    return {
      type: "note",
      title: noteInfo.title,
      content: noteInfo.content,
      teamId: undefined,
      teamName: undefined,
      isTeamAmbiguous: false,
      ambiguousTeams: undefined,
      ...(audioData || {}),
      tags: audioData
        ? ["#note", "#voice"]
        : ["#note"],
    };
  };

  /**
   * Corrects an API response when it misses clear shopping intent.
   * Preserves multiple reminders if returned by API.
   *
   * We do not override an API Reminder.
   */
  const correctApiClassification = (
    data: StructuredItemData,
    text: string,
    audioData?: {
      audioBlob: Blob;
      audioDuration: number;
      audioPreviewUrl?: string;
    }
  ): StructuredItemData => {
    // If multiple reminders were parsed, keep them and attach audio
    if (data.items && data.items.length > 1) {
      const itemsWithAudio = data.items.map((it) => ({
        ...it,
        teamId: it.teamId || data.teamId,
        teamName: it.teamName || data.teamName,
        isTeamAmbiguous: it.isTeamAmbiguous ?? data.isTeamAmbiguous,
        ambiguousTeams: it.ambiguousTeams ?? data.ambiguousTeams,
        ...(audioData || {}),
      }));
      return {
        ...data,
        teamId: data.teamId,
        teamName: data.teamName,
        isTeamAmbiguous: data.isTeamAmbiguous,
        ambiguousTeams: data.ambiguousTeams,
        ...(audioData || {}),
        items: itemsWithAudio,
      };
    }

    // Client-side recovery if API merged multiple timed reminders into a single item
    const sourceText = text || data.rawTranscript || "";
    if (sourceText) {
      const offset = new Date().getTimezoneOffset();
      const recoveredMulti = parseMultipleReminders(sourceText, new Date(), offset);
      if (recoveredMulti && recoveredMulti.length > 1) {
        return buildMultiReminderData(recoveredMulti, sourceText, audioData, {
          teamId: data.teamId,
          teamName: data.teamName,
          isTeamAmbiguous: data.isTeamAmbiguous,
          ambiguousTeams: data.ambiguousTeams,
        });
      }
    }

    // If the API classified it as a list OR returned checklist items, preserve as a list!
    if (data.type === "list" || (Array.isArray(data.checklist) && data.checklist.length > 0)) {
      return {
        ...data,
        type: "list",
        teamId: undefined,
        teamName: undefined,
        isTeamAmbiguous: false,
        ambiguousTeams: undefined,
        ...(audioData || {}),
        tags: audioData
          ? ["#list", "#voice"]
          : data.tags?.length
            ? data.tags
            : ["#list"],
      };
    }

    // If the API returned a note, but text has explicit list/kit intent, upgrade to list
    if (data.type === "note" && isExplicitListRequest(text)) {
      const listInfo = generateSmartListInfo(text);
      if (listInfo.checklist && listInfo.checklist.length > 0) {
        return {
          ...data,
          type: "list",
          title: listInfo.title,
          content: listInfo.content,
          checklist: listInfo.checklist,
          teamId: undefined,
          teamName: undefined,
          isTeamAmbiguous: false,
          ambiguousTeams: undefined,
          ...(audioData || {}),
          tags: audioData
            ? ["#list", "#voice"]
            : data.tags?.length
              ? data.tags
              : ["#list"],
        };
      }
    }

    // Notes MUST remain personal
    if (data.type === "note") {
      return {
        ...data,
        teamId: undefined,
        teamName: undefined,
        isTeamAmbiguous: false,
        ambiguousTeams: undefined,
        ...(audioData || {}),
      };
    }

    // Reminders
    return {
      ...data,
      ...(audioData || {}),
    };
  };

  // Handle manual text submission
  const handleTextSubmit = async (values: CaptureFormValues) => {
    if (isProcessing) return;

    setIsProcessing(true);
    setProcessingStatus("Structuring text...");

    try {
      const clientTimezoneOffset = new Date().getTimezoneOffset();
      const clientTimezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone;
      const clientNowISO = new Date().toISOString();
      const clientNowLocal = new Date().toString();

      const teamsPayload = userTeams?.map((t) => ({ id: t._id, name: t.name })) || [];

      const res = await fetch("/api/ai/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: values.text,
          userId: userId || undefined,
          teams: teamsPayload,
          clientTimezone,
          clientTimezoneOffset,
          clientNowISO,
          clientNowLocal,
        }),
      });

      let data: (StructuredItemData & { error?: string; aiWarning?: string }) | null = null;
      const responseText = await res.text();
      try {
        data = responseText
          ? (JSON.parse(responseText) as StructuredItemData & {
            error?: string;
            aiWarning?: string;
          })
          : null;
      } catch {
        data = null;
      }

      if (!res.ok || !data) {
        const errMsg =
          data?.error ||
          `HTTP ${res.status} (${res.statusText || "Server Error"})`;
        console.warn("[SmartCaptureBar] AI text request failed, using local parser:", errMsg);
        toast(
          `${formatDetailedError(errMsg, "AI Structuring")} — parsed locally`,
          { icon: "⚠️", duration: 4500 }
        );
        setPreviewData(createFallbackPreview(values.text));
      } else {
        if (data.aiWarning) {
          toast(`${data.aiWarning} — structured locally`, {
            icon: "⚠️",
            duration: 4500,
          });
        }
        setPreviewData(
          correctApiClassification(data, values.text)
        );
      }

      setIsPreviewOpen(true);
      reset();
    } catch (err: unknown) {
      const detailed = formatDetailedError(err, "AI Structuring");
      console.warn("[SmartCaptureBar] Text submission fallback:", detailed);
      toast(`${detailed} — parsed locally`, { icon: "⚠️", duration: 4500 });
      setPreviewData(createFallbackPreview(values.text));
      setIsPreviewOpen(true);
      reset();
    } finally {
      setIsProcessing(false);
      setProcessingStatus("");
    }
  };

  const handleTextError = () => {
    toast.error(
      "Please enter some text or click the microphone to record"
    );
  };

  // Handle Stop Recording & Transcribe
  const handleStopAndProcess = async () => {
    setIsProcessing(true);
    setProcessingStatus(
      "Transcribing audio & structuring with AI..."
    );

    const result = await stopRecording();

    if (!result || result.blob.size === 0) {
      setIsProcessing(false);
      setProcessingStatus("");
      return;
    }

    // Audio size and duration validations
    if (result.duration < 1) {
      setIsProcessing(false);
      setProcessingStatus("");
      toast.error(
        "Recording is too short (minimum 1 second). Please speak clearly."
      );
      return;
    }

    if (result.blob.size > 15 * 1024 * 1024) {
      setIsProcessing(false);
      setProcessingStatus("");
      toast.error("Audio recording exceeds 15MB size limit.");
      return;
    }

    try {
      const formData = new FormData();

      const rawMime = (result.blob.type || "").toLowerCase();

      let filename = "voice-recording.webm";
      let cleanType = "audio/webm";

      if (rawMime.includes("mp4") || rawMime.includes("m4a")) {
        filename = "voice-recording.mp4";
        cleanType = "audio/mp4";
      } else if (rawMime.includes("ogg")) {
        filename = "voice-recording.ogg";
        cleanType = "audio/ogg";
      } else if (rawMime.includes("wav")) {
        filename = "voice-recording.wav";
        cleanType = "audio/wav";
      }

      // Remove codec parameters for backend and Whisper compatibility.
      const sanitizedBlob = new Blob([result.blob], {
        type: cleanType,
      });

      formData.append("audio", sanitizedBlob, filename);

      formData.append(
        "fallbackText",
        (result.browserTranscript || "").trim()
      );

      formData.append(
        "clientTimezone",
        Intl.DateTimeFormat().resolvedOptions().timeZone
      );

      formData.append(
        "clientTimezoneOffset",
        new Date().getTimezoneOffset().toString()
      );

      formData.append(
        "clientNowISO",
        new Date().toISOString()
      );

      formData.append(
        "clientNowLocal",
        new Date().toString()
      );

      if (userId) {
        formData.append("userId", userId);
      }

      const teamsPayload = userTeams?.map((t) => ({ id: t._id, name: t.name })) || [];
      if (teamsPayload.length > 0) {
        formData.append("teams", JSON.stringify(teamsPayload));
      }

      const res = await fetch("/api/ai/process", {
        method: "POST",
        body: formData,
      });

      let data: (StructuredItemData & { error?: string; aiWarning?: string }) | null = null;
      const responseText = await res.text();
      try {
        data = responseText
          ? (JSON.parse(responseText) as StructuredItemData & {
            error?: string;
            aiWarning?: string;
          })
          : null;
      } catch {
        data = null;
      }

      if (!res.ok || !data) {
        const text = (result.browserTranscript || "").trim();
        const serverErr =
          data?.error ||
          (res.status === 413
            ? "Audio recording is too large for the server (HTTP 413)."
            : `HTTP ${res.status} (${res.statusText || "Server Error"})`);

        if (!text) {
          setIsProcessing(false);
          setProcessingStatus("");

          toast.error(
            formatDetailedError(serverErr, "Voice Processing"),
            { duration: 6000 }
          );

          return;
        }

        toast(
          `${formatDetailedError(serverErr, "AI Voice")} — using browser speech recognition`,
          {
            icon: "🎙️",
            duration: 5000,
          }
        );

        setPreviewData(
          createFallbackPreview(text, {
            audioBlob: sanitizedBlob,
            audioDuration: result.duration,
            audioPreviewUrl: result.url,
          })
        );

        setIsPreviewOpen(true);
      } else {
        if (data.aiWarning) {
          toast(`${data.aiWarning} — structured locally`, {
            icon: "⚠️",
            duration: 5000,
          });
        } else if (data.isQuotaExhausted) {
          toast(
            "[Quota / Rate Limit - AI] Transcribed via browser speech recognition because AI quota was reached.",
            {
              icon: "🎙️",
              duration: 6000,
            }
          );
        } else {
          toast.success("Transcribed & structured with AI! ✨");
        }

        const text = (result.browserTranscript || "").trim();

        // Use the API classification unless it misses explicit
        // shopping/checklist intent.
        let finalPreview: StructuredItemData = {
          ...data,
          audioBlob: sanitizedBlob,
          audioDuration: result.duration,
          audioPreviewUrl: result.url,
        };

        if (data.items && data.items.length > 1) {
          finalPreview.items = data.items.map((it: StructuredItemData) => ({
            ...it,
            audioBlob: sanitizedBlob,
            audioDuration: result.duration,
            audioPreviewUrl: result.url,
          }));
        }

        const transcriptForRecovery = text || data.rawTranscription || "";
        if (transcriptForRecovery) {
          finalPreview = correctApiClassification(
            finalPreview,
            transcriptForRecovery,
            {
              audioBlob: sanitizedBlob,
              audioDuration: result.duration,
              audioPreviewUrl: result.url,
            }
          );
        }

        setPreviewData(finalPreview);
        setIsPreviewOpen(true);
      }
    } catch (err: unknown) {
      const text = (result.browserTranscript || "").trim();
      const detailed = formatDetailedError(err, "Voice Processing");
      console.error("[SmartCaptureBar] Voice processing error:", detailed, err);

      if (!text) {
        toast.error(detailed, { duration: 6000 });
        return;
      }

      toast(`${detailed} — using browser speech recognition`, {
        icon: "🎙️",
        duration: 5000,
      });

      setPreviewData(
        createFallbackPreview(text, {
          audioBlob: result.blob,
          audioDuration: result.duration,
          audioPreviewUrl: result.url,
        })
      );

      setIsPreviewOpen(true);
    } finally {
      setIsProcessing(false);
      setProcessingStatus("");
    }
  };

  const handleCancelRecording = () => {
    cancelRecording();
    toast("Recording discarded", {
      icon: "🗑️",
    });
  };

  return (
    <>
      <div className="w-full">
        {/* Error notification if mic permissions failed */}
        {recorderError && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {recorderError}
          </div>
        )}

        {/* Processing Spinner Notification */}
        {isProcessing && (
          <div className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs font-medium text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300 animate-pulse">
            <svg
              className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>

            {processingStatus}
          </div>
        )}

        {/* Recording Active Tray */}
        {isRecording ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#1d7a8f]/35 bg-white p-3 sm:p-3.5 shadow-sm dark:border-[#1d7a8f]/25 dark:bg-zinc-900">
            <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-3 w-3 sm:h-3.5 sm:w-3.5">
                  {!isPaused && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                  )}

                  <span
                    className={`relative inline-flex h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full ${isPaused ? "bg-amber-500" : "bg-rose-500"
                      }`}
                  />
                </span>

                <span className="font-mono text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {formattedTime}
                </span>

                <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {isPaused ? "Paused" : "Recording..."}
                </span>
              </div>

              {/* Cancel on mobile top-right */}
              <button
                type="button"
                onClick={handleCancelRecording}
                className="sm:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
                title="Discard recording"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Live Waveform Visualizer */}
            <div className="w-full sm:flex-1 sm:max-w-xs flex justify-center py-0.5 sm:py-0">
              <WaveformVisualizer
                analyser={analyser}
                isPaused={isPaused}
              />
            </div>

            {/* Control buttons */}
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              {isPaused ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1 sm:flex-none h-9 text-xs"
                  onClick={resumeRecording}
                >
                  ▶ Resume
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1 sm:flex-none h-9 text-xs"
                  onClick={pauseRecording}
                >
                  ⏸ Pause
                </Button>
              )}

              {/* Stop & Transcribe */}
              <Button
                type="button"
                size="sm"
                onClick={handleStopAndProcess}
                disabled={isProcessing}
                className="flex-1 sm:flex-none h-9 bg-[#1d7a8f] hover:bg-[#18687a] dark:bg-[#1d7a8f]/85 dark:hover:bg-[#1d7a8f] text-white text-xs font-semibold"
              >
                <span>⏹</span> Done
              </Button>

              {/* Cancel desktop */}
              <button
                type="button"
                onClick={handleCancelRecording}
                className="hidden sm:block rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
                title="Discard recording"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        ) : (
          /* Normal Capture Input Bar */
          <div>
            <form
              onSubmit={handleSubmit(
                handleTextSubmit,
                handleTextError
              )}
              className="flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-white px-2.5 py-2 shadow-xs transition-all focus-within:border-[#1d7a8f]/60 focus-within:ring-2 focus-within:ring-[#1d7a8f]/15 dark:border-white/[0.09] dark:bg-[#141720] dark:shadow-sm dark:focus-within:border-[#1d7a8f]/50"
            >
              {/* Left Keyboard Focus Button + Divider */}
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById("capture-thought-input");
                  input?.focus();
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-900 dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white transition-colors cursor-pointer"
                title="Focus text input"
                aria-label="Focus text input"
              >
                <Keyboard className="h-4.5 w-4.5" />
              </button>

              <span className="h-6 w-px shrink-0 bg-zinc-200 dark:bg-white/15" aria-hidden="true" />

              <input
                type="text"
                id="capture-thought-input"
                {...register("text")}
                disabled={isProcessing}
                placeholder="Speak or type a reminder..."
                className="flex-1 bg-transparent px-1.5 py-1.5 text-sm font-medium text-zinc-900 placeholder-zinc-400 focus:outline-none dark:text-white dark:placeholder-zinc-400 min-w-0"
              />

              {/* Subtle Decorative Waveform when idle and empty */}
              {!typedText?.trim() && (
                <div
                  className="hidden xs:flex sm:flex items-center gap-[3px] px-1 opacity-75 pointer-events-none"
                  aria-hidden="true"
                >
                  {[5, 10, 7, 16, 22, 12, 18, 8, 5].map((h, idx) => (
                    <span
                      key={idx}
                      className="w-[2.5px] rounded-full bg-[#1d7a8f]/40 dark:bg-[#5fb8cc]/35"
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>
              )}

              {/* Save Button (shown cleanly when text is typed) */}
              {typedText?.trim() && (
                <Button
                  type="submit"
                  disabled={isProcessing}
                  size="sm"
                  className="h-9 px-3 rounded-xl bg-[#1d7a8f] hover:bg-[#18687a] dark:bg-[#1d7a8f]/85 dark:hover:bg-[#1d7a8f] text-white font-semibold text-xs shrink-0 flex items-center gap-1 transition-all cursor-pointer"
                  title="Save typed text"
                >
                  {isProcessing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>Save</span>
                </Button>
              )}

              {/* Dimmed Circular Mic Record Button */}
              <button
                type="button"
                onClick={startRecording}
                disabled={isProcessing}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1d7a8f] hover:bg-[#18687a] dark:bg-[#1d7a8f]/85 dark:hover:bg-[#1d7a8f] text-white border border-[#1d7a8f]/30 dark:border-[#5fb8cc]/25 shadow-sm transition-transform active:scale-95 focus:outline-none cursor-pointer disabled:opacity-50"
                title="Record voice note"
                aria-label="Record voice note"
              >
                <Mic className="h-5 w-5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Editable Preview Modal */}
      <ItemPreviewDialog
        isOpen={isPreviewOpen}
        itemData={previewData}
        userId={userId}
        onClose={() => {
          setIsPreviewOpen(false);
          setPreviewData(null);
        }}
        onSave={async (finalData) => {
          await onSaveItem(finalData);
          setIsPreviewOpen(false);
          setPreviewData(null);
        }}
      />
    </>
  );
}
