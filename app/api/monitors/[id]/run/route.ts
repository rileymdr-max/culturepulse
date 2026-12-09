import { NextRequest, NextResponse } from "next/server";
import { requireSession, notFound, serverError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { runMonitor, splitDueMonitors } from "@/lib/monitor-engine";
import { computeAccelerationSignal, isComparableSnapshot } from "@/lib/acceleration";

export const maxDuration = 300;

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error: authError } = await requireSession();
  if (authError) return authError;

  try {
    const monitor = await prisma.monitor.findFirst({
      where: { id: params.id, userId: session.user.id },
      include: { subculture: true },
    });
    if (!monitor) return notFound("Monitor not found.");

    // Same refresh limit as the scheduled runs (once / twice / 4× a day by plan).
    const { waiting } = await splitDueMonitors([monitor]);
    if (waiting.length) {
      const nextRunAt = waiting[0].nextRunAt;
      return NextResponse.json(
        {
          error: "too_soon",
          message: `This monitor was refreshed recently. Your plan refreshes it again from ${nextRunAt.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC.`,
          nextRunAt: nextRunAt.toISOString(),
        },
        { status: 429 }
      );
    }

    await runMonitor(monitor);

    const updated = await prisma.monitor.findUnique({
      where: { id: params.id },
      include: {
        subculture: {
          select: { id: true, name: true, slug: true, category: true, description: true },
        },
        snapshots: { orderBy: { capturedAt: "desc" }, take: 64 },
      },
    });

    return NextResponse.json({
      monitor: {
        ...updated,
        snapshots: updated!.snapshots.filter(isComparableSnapshot),
        signal: computeAccelerationSignal(updated!.snapshots),
      },
    });
  } catch (err) {
    console.error("[monitors/[id]/run]", err);
    return serverError();
  }
}
