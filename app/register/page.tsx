"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BTN_GO, INPUT, LABEL } from "@/components/marketing/brand";
import { AuthShell, FormNotice } from "@/components/marketing/auth-shell";
import { LAUNCH_LABEL, SIGNUPS_OPEN } from "@/lib/launch";

export default function RegisterPage() {
  return (
    <AuthShell
      headline={
        <>
          Every trend starts as a <span className="text-[#0B6B45]">subculture</span>.
        </>
      }
      title="Create your account"
      subtitle={
        SIGNUPS_OPEN
          ? "Create your account, then pick a plan or a one-time Brand Culture Snapshot. New accounts are reviewed, usually within a day."
          : `Accounts are invite-only until we open in ${LAUNCH_LABEL}.`
      }
      switchPrompt="Already have an account?"
      switchHref="/login"
      switchLabel="Sign in"
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-[#F2EDE3]" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}

/** Shown before launch to anyone without an invite link. */
function SignupsClosed({ inviteProblem }: { inviteProblem: boolean }) {
  return (
    <div className="space-y-4">
      {inviteProblem && (
        <FormNotice tone="error">
          This invite link has already been used or isn&rsquo;t valid. If you&rsquo;ve made your account,{" "}
          <Link href="/login" className="underline">sign in</Link>.
        </FormNotice>
      )}
      <p className="text-[15px] leading-relaxed text-[#3B3832]">
        CulturePulse opens in {LAUNCH_LABEL}. We&rsquo;re inviting people in a few at a time. Join the early-access
        list and we&rsquo;ll send you a personal link.
      </p>
      <Link href="/waitlist" className={cn(BTN_GO, "w-full")}>
        Request early access
      </Link>
      <p className="text-sm text-[#66625A]">
        Joining a teammate&rsquo;s workspace? Open the link in your invite email; it lets you create an account.
      </p>
    </div>
  );
}

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const invite = params.get("invite");
  // Team invites send people to /login?callbackUrl=/join/<token>, then here.
  const callbackUrl = params.get("callbackUrl");
  const teamInvite = !!callbackUrl?.startsWith("/join/");

  const [inviteState, setInviteState] = useState<"none" | "checking" | "valid" | "invalid">(invite ? "checking" : "none");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!invite) return;
    fetch(`/api/waitlist?invite=${encodeURIComponent(invite)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.valid) {
          setName(d.name ?? "");
          setEmail(d.email ?? "");
          setInviteState("valid");
        } else setInviteState("invalid");
      })
      .catch(() => setInviteState("invalid"));
  }, [invite]);

  if (inviteState === "checking") return <div className="h-64 animate-pulse rounded-xl bg-[#F2EDE3]" />;
  if (!SIGNUPS_OPEN && inviteState !== "valid" && !teamInvite) {
    return <SignupsClosed inviteProblem={inviteState === "invalid"} />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, invite: inviteState === "valid" ? invite : undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "We couldn’t create your account. Please try again.");
      } else {
        const next = callbackUrl ? `&callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
        router.push(data.pending ? "/login?pending=true" : `/login?registered=true${next}`);
      }
    } catch {
      setError("Something went wrong on our side. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {inviteState === "valid" && (
        <p className="mb-5 rounded-lg bg-[#C7F2D9] px-3.5 py-2.5 text-sm">
          Welcome! Your early-access invite is ready. Your account will be active as soon as you create it.
        </p>
      )}
      {error && <FormNotice tone="error">{error}</FormNotice>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="name" className={LABEL}>
            Name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT}
          />
        </div>

        <div>
          <label htmlFor="email" className={LABEL}>
            Work email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
            placeholder="you@company.com"
          />
        </div>

        <div>
          <label htmlFor="password" className={LABEL}>
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT}
            aria-describedby="password-hint"
          />
          <p id="password-hint" className="mt-1.5 text-sm text-[#66625A]">
            At least 6 characters.
          </p>
        </div>

        <button type="submit" disabled={loading} className={cn(BTN_GO, "mt-2 w-full")}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {loading ? "Creating your account…" : "Create account"}
        </button>
      </form>
    </>
  );
}
