import { NextRequest, NextResponse } from "next/server";
import { convexServer } from "@/lib/convex-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { classifyError } from "@/lib/error-utils";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, itemId, minutes, userId } = body;

    if (!itemId) {
      return NextResponse.json(
        { error: "[Validation Error] Missing itemId", errorCategory: "Validation Error" },
        { status: 400 }
      );
    }

    if (action === "done") {
      const result = await convexServer.mutation(
        api.items.toggleReminderStatus,
        {
          itemId: itemId as Id<"items">,
          userId: userId ? (userId as Id<"users">) : undefined,
        }
      );
      return NextResponse.json({ success: true, result });
    }

    if (action === "snooze") {
      const snoozeMinutes = typeof minutes === "number" && minutes > 0 ? minutes : 15;
      await convexServer.mutation(api.items.snoozeReminder, {
        itemId: itemId as Id<"items">,
        minutes: snoozeMinutes,
      });
      return NextResponse.json({ success: true, snoozedMinutes: snoozeMinutes });
    }

    return NextResponse.json(
      { error: `[Validation Error] Unknown action: ${action}`, errorCategory: "Validation Error" },
      { status: 400 }
    );
  } catch (error: unknown) {
    const classified = classifyError(error, "Notification Action");
    console.error("[/api/notifications/action]", classified.formatted, error);
    return NextResponse.json(
      { error: classified.formatted, errorCategory: classified.category },
      { status: 500 }
    );
  }
}
