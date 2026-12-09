/**
 * GET /api/admin/waitlist              → { entries } newest first
 * GET /api/admin/waitlist?format=csv   → the whole list as a CSV download
 *                                        (for HubSpot import or a spreadsheet)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const CSV_COLUMNS = [
  "name", "email", "company", "role", "planInterest", "source", "useCase", "createdAt", "invitedAt", "joinedAt",
] as const;

function csvCell(v: unknown): string {
  if (v == null) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  // Stop spreadsheet apps from running anything that looks like a formula.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const entries = await prisma.waitlistEntry.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, email: true, company: true, role: true, useCase: true, planInterest: true,
      source: true, createdAt: true, invitedAt: true, joinedAt: true,
    },
  });

  if (req.nextUrl.searchParams.get("format") === "csv") {
    const lines = [CSV_COLUMNS.join(","), ...entries.map((e) => CSV_COLUMNS.map((c) => csvCell(e[c])).join(","))];
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="culturepulse-waitlist-${date}.csv"`,
      },
    });
  }

  return NextResponse.json({ entries });
}
