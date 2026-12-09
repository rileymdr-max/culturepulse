/**
 * POST /api/waitlist
 * Public "request early access" form. No account is created: the entry is
 * stored in WaitlistEntry, the person gets a confirmation email and the admin
 * gets an alert. Submitting again with the same email updates the entry
 * (no repeat emails) and returns the same success response.
 *
 * GET /api/waitlist?invite=TOKEN
 * Looks up an invite link so /register can prefill the name and email.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/api-helpers";
import { sendWaitlistAlert, sendWaitlistConfirmation } from "@/lib/email";
import { LAUNCH_LABEL, WAITLIST_PLANS } from "@/lib/launch";

const ADMIN_EMAIL = "rileymdr@gmail.com";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  company: optionalText(150),
  role: optionalText(100),
  useCase: optionalText(1000),
  planInterest: z.enum(WAITLIST_PLANS).optional().nullable(),
  source: optionalText(60),
  /** Honeypot: real people never see or fill this field. */
  website: z.string().optional(),
});

function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function POST(req: NextRequest) {
  const limit = await checkRateLimit(`ip:${clientIp(req)}:waitlist`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many tries. Please wait a minute and try again." }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please add your name and a valid email." }, { status: 400 });
  }
  const { website, ...data } = parsed.data;

  // Bots fill every field. Pretend it worked so they don't retry.
  if (website) return NextResponse.json({ ok: true });

  try {
    const existing = await prisma.waitlistEntry.findUnique({ where: { email: data.email }, select: { id: true } });

    if (existing) {
      // Keep what they told us before when the new submission leaves a field blank.
      await prisma.waitlistEntry.update({
        where: { id: existing.id },
        data: Object.fromEntries(Object.entries(data).filter(([, v]) => v != null)),
      });
      return NextResponse.json({ ok: true });
    }

    await prisma.waitlistEntry.create({ data });

    // Emails are a convenience: the entry is saved either way.
    await Promise.allSettled([
      sendWaitlistConfirmation({ toEmail: data.email, toName: data.name, launchLabel: LAUNCH_LABEL }),
      sendWaitlistAlert({ toEmail: ADMIN_EMAIL, ...data }),
    ]).then((results) =>
      results.forEach((r) => r.status === "rejected" && console.error("[waitlist] email failed", r.reason))
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("[waitlist]", err);
    return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("invite");
  if (!token) return NextResponse.json({ error: "Missing invite." }, { status: 400 });

  const limit = await checkRateLimit(`ip:${clientIp(req)}:waitlist-invite`, 20, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Too many tries." }, { status: 429 });

  const entry = await prisma.waitlistEntry.findUnique({
    where: { inviteToken: token },
    select: { name: true, email: true, invitedAt: true, joinedAt: true },
  });
  if (!entry?.invitedAt) return NextResponse.json({ valid: false });
  if (entry.joinedAt) return NextResponse.json({ valid: false, used: true });
  return NextResponse.json({ valid: true, name: entry.name, email: entry.email });
}
