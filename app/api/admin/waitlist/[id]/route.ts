/**
 * PATCH /api/admin/waitlist/:id   { action: "invite" | "remove" }
 *  - invite: emails them a personal link to create an account. Accounts made
 *            from that link are approved automatically. Inviting again resends
 *            the same link.
 *  - remove: deletes the waitlist entry (not any account they already made).
 */

import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { sendWaitlistInvite } from "@/lib/email";

const bodySchema = z.object({ action: z.enum(["invite", "remove"]) });

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400 });

  const entry = await prisma.waitlistEntry.findUnique({ where: { id: params.id } });
  if (!entry) return NextResponse.json({ error: "Not found." }, { status: 404 });

  if (parsed.data.action === "remove") {
    await prisma.waitlistEntry.delete({ where: { id: entry.id } });
    return NextResponse.json({ ok: true, removed: true });
  }

  if (entry.joinedAt) {
    return NextResponse.json({ error: "They've already created their account." }, { status: 400 });
  }

  const token = entry.inviteToken ?? randomBytes(24).toString("base64url");
  await prisma.waitlistEntry.update({
    where: { id: entry.id },
    data: { inviteToken: token, invitedAt: new Date() },
  });

  let emailed = true;
  try {
    await sendWaitlistInvite({ toEmail: entry.email, toName: entry.name, token });
  } catch (err) {
    emailed = false;
    console.error("[admin/waitlist] invite email failed", err);
  }

  // Returned so the admin can copy it into a personal email or LinkedIn message.
  const link = `${req.nextUrl.origin}/register?invite=${token}`;
  return NextResponse.json({ ok: true, invited: true, emailed, link });
}
