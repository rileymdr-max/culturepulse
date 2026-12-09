"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BTN_GO, INPUT, LABEL, LINK } from "@/components/marketing/brand";
import { AuthShell, FormNotice } from "@/components/marketing/auth-shell";
import { LAUNCH_LABEL, WAITLIST_PLANS } from "@/lib/launch";
import { PLANS, type PlanId } from "@/lib/plans";

const BOOK_DEMO_HREF = "https://calendly.com/rileymdr/30min";

function planName(plan: string | null): string | null {
  if (!plan) return null;
  if (plan === "snapshot") return "the Brand Culture Snapshot";
  return PLANS[plan as PlanId] ? `the ${PLANS[plan as PlanId].name} plan` : null;
}

function WaitlistForm() {
  const params = useSearchParams();
  const rawPlan = params.get("plan");
  const plan = (WAITLIST_PLANS as readonly string[]).includes(rawPlan ?? "") ? rawPlan : null;
  // ?utm_source=linkedin or ?ref=linkedin on the link you post
  const source = (params.get("utm_source") || params.get("ref") || "").slice(0, 60) || undefined;

  const [form, setForm] = useState({ name: "", email: "", company: "", role: "", useCase: "", website: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, planInterest: plan, source }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "We couldn’t add you. Please try again.");
      else setDone(true);
    } catch {
      setError("Something went wrong on our side. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-[#0B6B45]">
          <CheckCircle2 className="h-5 w-5" aria-hidden />
          You&rsquo;re on the list.
        </div>
        <p className="text-[15px] leading-relaxed text-[#3B3832]">
          Thanks{form.name ? `, ${form.name.split(" ")[0]}` : ""}. We&rsquo;ve sent a confirmation to{" "}
          <strong>{form.email}</strong> and will be in touch personally before we open in {LAUNCH_LABEL}.
        </p>
        <p className="text-[15px] text-[#3B3832]">
          Want to see it sooner?{" "}
          <a href={BOOK_DEMO_HREF} target="_blank" rel="noopener noreferrer" className={LINK}>
            Book a walkthrough
          </a>{" "}
          or <Link href="/#demo" className={LINK}>watch the demo</Link>.
        </p>
      </div>
    );
  }

  const planLabel = planName(plan);

  return (
    <>
      {planLabel && (
        <p className="mb-5 rounded-lg bg-[#C7F2D9] px-3.5 py-2.5 text-sm">
          You&rsquo;re asking about <strong>{planLabel}</strong>. We&rsquo;ll follow up with the details.
        </p>
      )}
      {error && <FormNotice tone="error">{error}</FormNotice>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="name" className={LABEL}>Name</label>
          <input id="name" type="text" autoComplete="name" required maxLength={100}
            value={form.name} onChange={set("name")} className={INPUT} />
        </div>

        <div>
          <label htmlFor="email" className={LABEL}>Work email</label>
          <input id="email" type="email" autoComplete="email" required maxLength={200}
            value={form.email} onChange={set("email")} className={INPUT} placeholder="you@company.com" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="company" className={LABEL}>Company</label>
            <input id="company" type="text" autoComplete="organization" maxLength={150}
              value={form.company} onChange={set("company")} className={INPUT} />
          </div>
          <div>
            <label htmlFor="role" className={LABEL}>Role</label>
            <input id="role" type="text" autoComplete="organization-title" maxLength={100}
              value={form.role} onChange={set("role")} className={INPUT} placeholder="e.g. Brand strategist" />
          </div>
        </div>

        <div>
          <label htmlFor="useCase" className={LABEL}>
            What would you use it for? <span className="font-normal text-[#66625A]">(optional)</span>
          </label>
          <textarea id="useCase" rows={3} maxLength={1000}
            value={form.useCase} onChange={set("useCase")} className={cn(INPUT, "resize-y")}
            placeholder="A brand, a client, a category you want to get ahead of…" />
        </div>

        {/* Honeypot for bots: hidden from people and screen readers. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="website">Website</label>
          <input id="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
        </div>

        <button type="submit" disabled={loading} className={cn(BTN_GO, "mt-2 w-full")}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {loading ? "Adding you…" : "Request early access"}
        </button>
        <p className="text-xs leading-relaxed text-[#66625A]">
          We&rsquo;ll only use your details to contact you about CulturePulse access. No spam, and you can ask us to
          remove you any time.
        </p>
      </form>
    </>
  );
}

export default function WaitlistPage() {
  return (
    <AuthShell
      headline={
        <>
          Be first to see the <span className="text-[#0B6B45]">next</span> breakout.
        </>
      }
      title="Request early access"
      subtitle={`CulturePulse opens in ${LAUNCH_LABEL}. We're letting people in a few at a time. Join the list and we'll reach out personally.`}
      switchPrompt="Already have access?"
      switchHref="/login"
      switchLabel="Sign in"
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-[#F2EDE3]" />}>
        <WaitlistForm />
      </Suspense>
    </AuthShell>
  );
}
