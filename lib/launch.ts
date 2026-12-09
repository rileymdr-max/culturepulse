/**
 * Pre-launch switch. While sign-ups are closed, every "Get started" button
 * on the public site goes to the waitlist (/waitlist) instead of account
 * creation, and /api/auth/register only accepts people with an invite
 * (a waitlist invite link or a pending workspace invite).
 *
 * Turn sign-ups on at launch: set NEXT_PUBLIC_SIGNUPS_OPEN=true in Vercel
 * (Production) and redeploy. Anything else, or unset, means closed.
 * NEXT_PUBLIC_ so the same value works in browser and server code.
 */

export const SIGNUPS_OPEN = process.env.NEXT_PUBLIC_SIGNUPS_OPEN === "true";

/** Shown on the waitlist page and the hero while sign-ups are closed. */
export const LAUNCH_LABEL = "January 2027";

/** Where public "start" buttons point. */
export const SIGNUP_HREF = SIGNUPS_OPEN ? "/register" : "/waitlist";

/** Generic label for public "start" buttons. */
export const SIGNUP_LABEL = SIGNUPS_OPEN ? "Get started" : "Request early access";

/** Plans someone can say they're interested in from the pricing section. */
export const WAITLIST_PLANS = ["starter", "pro", "agency", "enterprise", "snapshot"] as const;

/** Pricing-section link: the real sign-up, or the waitlist with the plan noted. */
export function planSignupHref(plan: string): string {
  if (SIGNUPS_OPEN) return "/register";
  return (WAITLIST_PLANS as readonly string[]).includes(plan) ? `/waitlist?plan=${plan}` : "/waitlist";
}
