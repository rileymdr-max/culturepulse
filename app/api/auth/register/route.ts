/**
 * POST /api/auth/register
 * Creates a new user account with a bcrypt-hashed password.
 *
 * New accounts start unapproved: they can't sign in until the admin approves
 * them (Admin → Sign-ups), and the admin gets an email. People with a pending
 * workspace invite are approved automatically.
 *
 * Before launch (NEXT_PUBLIC_SIGNUPS_OPEN not "true", see lib/launch.ts) only
 * invited people can create an account: a waitlist invite link
 * (/register?invite=TOKEN, approved automatically) or a pending workspace
 * invite. Everyone else is pointed to the waitlist.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendSignupRequest } from "@/lib/email";
import { SIGNUPS_OPEN } from "@/lib/launch";

const ADMIN_EMAIL = "rileymdr@gmail.com";

const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  invite: z.string().max(100).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { name, email, password, invite } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const invited = await prisma.workspaceInvite.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, acceptedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    const waitlistInvite = invite
      ? await prisma.waitlistEntry.findUnique({
          where: { inviteToken: invite },
          select: { id: true, invitedAt: true, joinedAt: true },
        })
      : null;
    const validWaitlistInvite = !!waitlistInvite?.invitedAt && !waitlistInvite.joinedAt;

    if (!SIGNUPS_OPEN && !invited && !validWaitlistInvite && email !== ADMIN_EMAIL) {
      return NextResponse.json(
        {
          error: invite
            ? "This invite link has already been used or isn't valid. Sign in, or contact us for a new link."
            : "Sign-ups open in January. Join the early-access list and we'll invite you in.",
          code: "SIGNUPS_CLOSED",
        },
        { status: 403 }
      );
    }

    const approved = !!invited || validWaitlistInvite || email === ADMIN_EMAIL;

    const user = await prisma.user.create({
      data: { name, email, hashedPassword, approvedAt: approved ? new Date() : null },
      select: { id: true, email: true, name: true },
    });

    if (validWaitlistInvite) {
      await prisma.waitlistEntry.update({ where: { id: waitlistInvite!.id }, data: { joinedAt: new Date() } });
    }

    if (!approved) {
      try {
        await sendSignupRequest({ toEmail: ADMIN_EMAIL, name, email });
      } catch (err) {
        // The sign-up still shows in Admin → Sign-ups; email is a convenience.
        console.error("[register] admin notification failed", err);
      }
    }

    return NextResponse.json({ user, pending: !approved }, { status: 201 });
  } catch (err) {
    console.error("[register]", err);
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
