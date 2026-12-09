import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Check, Search, ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin";
import { HomePricing } from "@/components/marketing/home-pricing";
import { PendingLink } from "@/components/pending-link";
import { DemoVideoButton } from "@/components/marketing/demo-video-button";
import { PlatformLogos } from "@/components/platform-logo";
import { cn } from "@/lib/utils";
import { BRAND_ROOT, D, M, CARD, BTN_GO, BTN_INK, STICKER, Wordmark } from "@/components/marketing/brand";
import { SIGNUPS_OPEN, SIGNUP_HREF, SIGNUP_LABEL, LAUNCH_LABEL } from "@/lib/launch";

const DEMO_HREF = "https://calendly.com/rileymdr/30min";
const BTN_OUTLINE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-current px-7 py-[14px] text-[17px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4";
const PLATFORMS = ["Reddit", "TikTok", "Instagram", "X", "YouTube", "Bluesky", "Twitch", "Pinterest", "Google Trends"];

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { onboardedAt: true },
    });
    // Onboarding is for new sign-ups; the admin account never needs it.
    redirect(user?.onboardedAt || isAdmin(session.user.email) ? "/dashboard" : "/onboarding");
  }

  return (
    <div
      className={cn(BRAND_ROOT, "min-h-screen overflow-x-hidden")}
    >
      <SiteNav />

      <main>
        {/* ── Hero ── */}
        <section className="mx-auto grid max-w-[1360px] items-start gap-14 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-11 lg:px-11 lg:pb-24 lg:pt-12">
          <div>
            <h1 className={cn(D, "text-[64px] leading-[0.9] sm:text-[96px] xl:text-[120px] xl:leading-[0.88]")}>
              Every trend <br className="hidden sm:inline" />
              starts as a <br className="hidden sm:inline" />
              <span className="text-[#0B6B45]">subculture</span> <br className="hidden sm:inline" />
              <span className="bg-[linear-gradient(transparent_58%,#FFE14D_58%,#FFE14D_92%,transparent_92%)]">nobody&rsquo;s</span>{" "}
              watching.
            </h1>
            <p className="mt-7 max-w-[560px] text-lg leading-relaxed text-[#3B3832] sm:text-xl">
              CulturePulse reads the micro-communities where taste is made, scores which ones are about to break out,
              and writes the brief your team needs to show up first.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3 lg:gap-x-2.5">
              <PendingLink href={SIGNUP_HREF} arrow className={cn(BTN_GO, "lg:px-5 lg:text-base")}>
                {SIGNUPS_OPEN ? "Find your first breakout" : "Request early access"}
              </PendingLink>
              <DemoVideoButton className="lg:px-5 lg:text-base" />
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(BTN_OUTLINE, "text-[#111110] hover:bg-[#111110] hover:text-[#F2EDE3] focus-visible:outline-[#0B6B45] lg:px-5 lg:text-base")}
              >
                Book a demo
              </a>
            </div>
            <p className="mt-4 text-sm text-[#66625A]">
              {SIGNUPS_OPEN
                ? "Plans from $349/mo · or a one-time $499 Brand Culture Snapshot"
                : `Opening ${LAUNCH_LABEL} · plans from $349/mo`}
            </p>
            <p className={cn(M, "mt-10 text-xs uppercase tracking-[0.08em] text-[#66625A]")}>
              Listening across {PLATFORMS.join(" · ")}
            </p>
          </div>

          <HeroSignalCard />
        </section>

        {/* ── Demo video ── */}
        <section id="demo" className="scroll-mt-20 border-t-2 border-[#111110]">
          <div className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-11 lg:py-24">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
              <div>
                <span className={cn(STICKER, "-rotate-2 bg-[#FFE14D]")}>See it in action</span>
                <h2 className={cn(D, "mt-7 max-w-4xl text-5xl leading-[0.95] sm:text-6xl lg:text-7xl")}>
                  Two ways in. One <span className="text-[#0B6B45]">brief</span> out.
                </h2>
              </div>
              <p className="max-w-md text-lg leading-relaxed text-[#3B3832]">
                Describe any audience, or start from a brand&rsquo;s handle. Either way, CulturePulse finds the
                subculture and writes the brief. Under a minute, sound on.
              </p>
            </div>
            <figure className="mt-12">
              <div className={cn(CARD, "overflow-hidden")}>
                <video
                  className="block aspect-video w-full bg-[#F2EDE3]"
                  src="/videos/culturepulse-demo.mp4"
                  poster="/videos/culturepulse-demo-poster.jpg"
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="CulturePulse product demo with voiceover"
                >
                  <track kind="captions" src="/videos/culturepulse-demo.en.vtt" srcLang="en" label="English" />
                </video>
              </div>
              <figcaption className={cn(M, "mt-4 text-[11px] text-[#66625A]")}>
                Product demo, 54 seconds. Example brands and data.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="scroll-mt-20 border-t-2 border-[#111110]">
          <div className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-11 lg:py-24">
            <h2 className={cn(D, "max-w-3xl text-5xl leading-[0.95] sm:text-6xl lg:text-7xl")}>
              From a hunch to a <span className="text-[#0B6B45]">brief</span> in three moves
            </h2>
            <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
              {[
                {
                  title: "Search a subculture",
                  body: "Type any niche (gorpcore, BookTok, quiet luxury) and get velocity, top voices, platform split and the vocabulary the community actually uses.",
                },
                {
                  title: "Monitor for breakouts",
                  body: "Pin communities to your Signal Board. Each gets a Breakout Score from velocity, momentum and cross-platform strength, and you’re emailed when it spikes.",
                },
                {
                  title: "Generate a brief",
                  body: "One click turns a signal into a strategy brief: platform-specific angles, creative hooks, brand-fit notes and an urgency score.",
                },
              ].map((s, i) => (
                <li
                  key={s.title}
                  className="md:border-l-2 md:border-[#111110] md:px-8 md:first:border-l-0 md:first:pl-0 md:last:pr-0"
                >
                  <span className={cn(D, "block text-7xl leading-none text-[#0B6B45]")}>0{i + 1}</span>
                  <h3 className={cn(D, "mt-5 text-3xl")}>{s.title}</h3>
                  <p className="mt-3 text-[17px] leading-relaxed text-[#3B3832]">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Audience Audit ── */}
        <section id="features" className="scroll-mt-20 border-t-2 border-[#111110] bg-[#C7F2D9]">
          <div className="mx-auto grid max-w-[1360px] items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:px-11 lg:py-28">
            <div>
              <span className={cn(STICKER, "-rotate-3 bg-[#BBA8FF]")}>Audience Audit</span>
              <h2 className={cn(D, "mt-7 text-5xl leading-[0.95] sm:text-6xl lg:text-7xl")}>
                Enter a brand&rsquo;s handle. See which subcultures already love it.
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#2E3A33]">
                Audience Audit maps a brand&rsquo;s social following to the subcultures inside it, scores the fit of each
                one, and surfaces adjacent communities you aren&rsquo;t reaching yet.
              </p>
              <ul className="mt-8 space-y-3 text-[17px]">
                {[
                  "Subculture DNA for any public brand handle",
                  "A fit score for every community in the brand’s audience",
                  "Adjacent communities the brand isn’t reaching yet",
                ].map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-[#0B6B45]" strokeWidth={3} aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <BrandAuditCard />
          </div>
        </section>

        {/* ── Subculture Library + top creators ── */}
        <section id="library" className="scroll-mt-20 border-t-2 border-[#111110]">
          <div className="mx-auto grid max-w-[1360px] items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-11 lg:py-28">
            <div className="lg:order-2">
              <span className={cn(STICKER, "rotate-2 bg-[#FFE14D]")}>Subculture Library</span>
              <h2 className={cn(D, "mt-7 text-5xl leading-[0.95] sm:text-6xl lg:text-7xl")}>
                Know the community. Meet the <span className="text-[#0B6B45]">creators</span> it follows.
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#3B3832]">
                Every library profile maps a subculture&rsquo;s language, icons, moments and mindset from live community
                data, then names the independent creators its people actually engage with, platform by platform.
              </p>
              <ul className="mt-8 space-y-3 text-[17px]">
                {[
                  "Top creators on TikTok, Instagram, YouTube and X for every subculture",
                  "Ranked by engagement per post over 90 days, not follower count",
                  "Independent voices only: brands, cast and press are filtered out",
                  "Vernacular, icons, psychographics and brand-fit signals alongside",
                ].map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-[#0B6B45]" strokeWidth={3} aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:order-1">
              <TopCreatorsCard />
            </div>
          </div>
        </section>

        {/* ── Supporting features ── */}
        <section className="border-t-2 border-[#111110]">
          <div className="mx-auto grid max-w-[1360px] gap-8 px-4 py-20 sm:px-6 md:grid-cols-2 lg:px-11 lg:py-24">
            {[
              {
                tag: "Briefs",
                bg: "bg-[#BBA8FF]",
                title: "Content Briefs",
                body: "Briefs built from live signal context, with platform angles, timing hooks and urgency scoring, in under two minutes.",
              },
              {
                tag: "Alerts",
                bg: "bg-[#C7F2D9]",
                title: "Alerts and weekly digest",
                body: "Breakout alerts the moment a monitored community spikes, plus a Monday digest of what moved across your board.",
              },
            ].map((f, i) => (
              <article
                key={f.title}
                className={cn(
                  CARD,
                  "p-7 transition-transform duration-200 hover:-translate-y-1",
                  i === 0 ? "md:rotate-1" : "md:-rotate-1"
                )}
              >
                <span className={cn(STICKER, f.bg, "px-3 py-1 text-xs shadow-none")}>{f.tag}</span>
                <h3 className={cn(D, "mt-5 text-3xl")}>{f.title}</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-[#3B3832]">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" className="scroll-mt-20 border-t-2 border-[#111110] bg-[#FFFDF8]">
          <div className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-11 lg:py-24">
            <h2 className={cn(D, "max-w-3xl text-5xl leading-[0.95] sm:text-6xl lg:text-7xl")}>
              Priced by the <span className="text-[#0B6B45]">brands</span> you manage.
            </h2>
            <p className="mt-5 max-w-2xl text-lg text-[#3B3832]">
              Start with one brand, or bring your whole client roster. Big teams can talk to us about Enterprise.
            </p>
            <div className="mt-10">
              <HomePricing />
            </div>
          </div>
        </section>

        {/* ── Closing CTA ── */}
        <section className="border-t-2 border-[#111110] bg-[#0B6B45] text-[#F2EDE3]">
          <div className="mx-auto flex max-w-[1360px] flex-col items-start gap-10 px-4 py-20 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-11 lg:py-24">
            <div>
              <h2 className={cn(D, "text-6xl leading-[0.9] sm:text-7xl lg:text-8xl")}>
                Find your first <br className="hidden sm:inline" />
                <span className="text-[#FFE14D]">breakout</span> {SIGNUPS_OPEN ? "today" : "first"}.
              </h2>
              <p className="mt-5 text-lg text-[#F2EDE3]/80">
                {SIGNUPS_OPEN
                  ? "Start with a $499 Brand Culture Snapshot, credited toward your first month."
                  : `We open in ${LAUNCH_LABEL}. Join the list and we'll bring you in early.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              <PendingLink
                href={SIGNUP_HREF}
                arrow
                className={cn(BTN_GO, "bg-[#F2EDE3] text-[#111110] focus-visible:outline-[#F2EDE3]")}
              >
                {SIGNUPS_OPEN ? "Get started" : "Join the waitlist"}
              </PendingLink>
              <a
                href={DEMO_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(BTN_OUTLINE, "text-[#F2EDE3] hover:bg-[#F2EDE3] hover:text-[#0B6B45] focus-visible:outline-[#F2EDE3]")}
              >
                Book a demo
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#111110]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-6 px-4 py-8 text-sm text-[#66625A] sm:px-6 lg:px-11">
          <Wordmark />
          <nav className="flex gap-6">
            <a href="#how" className="hover:text-[#111110]">How it works</a>
            <a href="#pricing" className="hover:text-[#111110]">Pricing</a>
            <Link href="/login" className="hover:text-[#111110]">Sign in</Link>
          </nav>
          <p>© {new Date().getFullYear()} CulturePulse</p>
        </div>
      </footer>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────── */

function SiteNav() {
  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#111110] bg-[#F2EDE3]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center gap-9 px-4 sm:px-6 lg:px-11">
        <Link href="/" aria-label="CulturePulse home">
          <Wordmark />
        </Link>
        <nav className="hidden gap-7 text-[15px] font-medium text-[#66625A] md:flex">
          <a href="#demo" className="hover:text-[#111110]">Demo</a>
          <a href="#how" className="hover:text-[#111110]">How it works</a>
          <a href="#features" className="hover:text-[#111110]">Audience Audit</a>
          <a href="#library" className="hover:text-[#111110]">Library</a>
          <a href="#pricing" className="hover:text-[#111110]">Pricing</a>
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <Link href="/login" className="hidden text-[15px] font-medium hover:text-[#0B6B45] sm:inline">
            Sign in
          </Link>
          <PendingLink href={SIGNUP_HREF} className={BTN_INK}>
            {SIGNUPS_OPEN ? (
              SIGNUP_LABEL
            ) : (
              <>
                <span className="sm:hidden">Early access</span>
                <span className="hidden sm:inline">{SIGNUP_LABEL}</span>
              </>
            )}
          </PendingLink>
        </div>
      </div>
    </header>
  );
}

/* ── Hero card: the breakout, then the rest of this week's dispatch ──
   Example data, matching the structure of /dashboard/monitors. */

const DISPATCH = [
  {
    n: "ii.",
    name: "Dark academia",
    note: "YouTube video essays feeding BookTok reading lists.",
    vocab: "“annotated copy” · “tweed season”",
    score: 61,
    tier: "Trending",
  },
  {
    n: "iii.",
    name: "Van life",
    note: "Build-log threads picking up on Instagram Reels.",
    vocab: "“stealth camper” · “off-grid office”",
    score: 47,
    tier: "Rising",
  },
];

function HeroSignalCard() {
  return (
    <figure className="relative min-w-0 pt-6 motion-safe:animate-[cp-rise_600ms_cubic-bezier(.2,.7,.2,1)_both]">
      <style>{`@keyframes cp-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}`}</style>
      <span className={cn(STICKER, "absolute right-4 top-0 z-10 rotate-6 bg-[#BBA8FF] sm:right-6")}>
        1 breakout this week
      </span>
      <div className={cn(CARD, "overflow-hidden lg:-rotate-[1.2deg]")}>
        <div className={cn(M, "flex gap-3 whitespace-nowrap border-b-2 border-[#111110] bg-[#C7F2D9] px-4 py-2.5 text-xs text-[#66625A]")}>
          <span className="font-medium text-[#0B6B45]">● Breakout detected</span>
          <span className="hidden sm:inline">· 4 min ago</span>
        </div>

        <div className="px-5 pb-2 pt-4">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className={cn(M, "text-[11px] font-medium uppercase tracking-[0.06em] text-[#0B6B45]")}>
                Fashion · Reddit, TikTok, IG
              </p>
              <p className={cn(D, "mt-1 text-[30px] leading-tight")}>Quiet luxury</p>
              <p className="text-[13px] text-[#66625A]">Breakout Score</p>
            </div>
            <p className={cn(D, "text-[80px] leading-[0.9] text-[#0B6B45] sm:text-[92px]")}>84</p>
          </div>
          <svg viewBox="0 0 300 52" preserveAspectRatio="none" className="mt-1 block h-[52px] w-full" aria-hidden>
            <path
              d="M0 46 L30 44 L60 42 L90 43 L120 37 L150 34 L180 28 L210 21 L240 15 L270 8 L300 3 L300 52 L0 52Z"
              fill="#C7F2D9"
            />
            <path
              d="M0 46 L30 44 L60 42 L90 43 L120 37 L150 34 L180 28 L210 21 L240 15 L270 8 L300 3"
              fill="none"
              stroke="#0B6B45"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        <dl className="grid grid-cols-3 border-t-2 border-[#111110]">
          {[
            ["Velocity", "+38%"],
            ["Momentum", "72"],
            ["Cross-platform", "88"],
          ].map(([k, v], i) => (
            <div key={k} className={cn("px-4 py-2.5", i > 0 && "border-l-2 border-[#111110]")}>
              <dt className="text-xs text-[#66625A]">{k}</dt>
              <dd className={cn(D, "text-2xl tabular-nums")}>{v}</dd>
            </div>
          ))}
        </dl>

        <div className="flex items-baseline justify-between border-t-2 border-[#111110] px-5 pb-2 pt-3">
          <p className={cn(D, "text-[22px]")}>Also in this week&rsquo;s dispatch</p>
          <span className={cn(M, "text-[11px] text-[#66625A]")}>No. 46</span>
        </div>
        <ul>
          {DISPATCH.map((d) => (
            <li
              key={d.name}
              className="grid grid-cols-[24px_1fr_auto] items-start gap-3 border-t-[1.5px] border-[#DDD6C8] px-5 py-3"
            >
              <span className="font-serif text-[17px] italic text-[#0B6B45]">{d.n}</span>
              <div className="min-w-0">
                <p className={cn(D, "text-[21px] tracking-[0.01em]")}>{d.name}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-[#4A463F]">{d.note}</p>
                <p className={cn(M, "mt-1 text-[11px]")}>{d.vocab}</p>
              </div>
              <div className="text-right">
                <p className={cn(D, "text-4xl leading-none tabular-nums")}>{d.score}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#66625A]">{d.tier}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className={cn(M, "mt-4 text-right text-[11px] text-[#66625A]")}>Example data</figcaption>
    </figure>
  );
}

/* ── Audience Audit card ── */

const AUDIT_DNA = [
  { name: "Van life", fit: 82 },
  { name: "Ultralight hiking", fit: 74 },
  { name: "Gorpcore", fit: 69 },
  { name: "Climate optimism", fit: 52 },
];

function BrandAuditCard() {
  return (
    <figure className="min-w-0">
      <div className={cn(CARD, "overflow-hidden lg:rotate-1")}>
        <div className="border-b-2 border-[#111110] p-4">
          <div className="flex items-center gap-3 rounded-full border-2 border-[#111110] bg-white px-4 py-2">
            <Search className="h-4 w-4 text-[#66625A]" aria-hidden />
            <span className="flex-1 text-[15px]">@patagonia</span>
            <span className="rounded-full bg-[#111110] px-4 py-1.5 text-sm font-bold text-[#F2EDE3]">Audit</span>
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <p className={cn(D, "text-2xl")}>Subculture DNA</p>
          <ul className="mt-4 space-y-4">
            {AUDIT_DNA.map((d) => (
              <li key={d.name} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-[15px] sm:grid-cols-[9rem_1fr_3rem]">
                <span className="truncate">{d.name}</span>
                <div className="h-3 overflow-hidden rounded-full border-2 border-[#111110] bg-[#F2EDE3]">
                  <div className="h-full bg-[#0B6B45]" style={{ width: `${d.fit}%` }} />
                </div>
                <span className={cn(D, "text-right text-xl tabular-nums")}>{d.fit}%</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border-2 border-[#111110] bg-[#FFE14D] px-4 py-3 text-[15px]">
            <span>
              <span className="font-bold">New fit:</span> Bikepacking, growing{" "}
              <span className="tabular-nums">+24%</span> this month
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
          </div>
        </div>
      </div>
      <figcaption className={cn(M, "mt-4 text-[11px] text-[#2E3A33]")}>Audience Audit for an outdoor brand. Example data.</figcaption>
    </figure>
  );
}

/* ── Library: top creators card ──
   Made-up creators (no real people), matching the structure of the
   Top creators section on /dashboard/subcultures/[slug]. */

const CREATOR_TABS = ["TikTok", "Instagram", "YouTube", "X"];

const EXAMPLE_CREATORS = [
  { name: "Crumb Club Clara", handle: "@crumbclubclara", about: "Beginner loaves and starter rescues", followers: "412K", eng: "38K", rate: "9.2%" },
  { name: "Porch Loaf Pete", handle: "@porchloafpete", about: "Cottage bakery week-in-the-life", followers: "6K", eng: "11K", rate: "183%" },
  { name: "The Levain Lab", handle: "@thelevainlab", about: "Hydration tests and crumb shots", followers: "88K", eng: "4K", rate: "4.5%" },
];

function TopCreatorsCard() {
  return (
    <figure className="min-w-0">
      <div className={cn(CARD, "overflow-hidden lg:-rotate-1")}>
        <div className="flex items-end justify-between gap-4 border-b-2 border-[#111110] bg-[#FFE14D] px-5 py-4">
          <div className="min-w-0">
            <p className={cn(M, "text-[11px] font-medium uppercase tracking-[0.06em] text-[#3B3832]")}>Food · Library profile</p>
            <p className={cn(D, "mt-1 text-[30px] leading-tight")}>Sourdough bakers</p>
          </div>
          <p className={cn(M, "shrink-0 text-[11px] text-[#3B3832]")}>Top creators · last 90 days</p>
        </div>

        <div className="flex flex-wrap gap-2 border-b-2 border-[#111110] px-5 py-3" aria-hidden>
          {CREATOR_TABS.map((t, i) => (
            <span
              key={t}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border-2 border-[#111110] px-3 py-1 text-[13px] font-bold",
                i === 0 ? "bg-[#C7F2D9] shadow-[2px_2px_0_#111110]" : "bg-[#F2EDE3] text-[#66625A]"
              )}
            >
              <PlatformLogos platform={t} className="h-3.5 w-3.5" />
              {t}
            </span>
          ))}
        </div>

        <ol>
          {EXAMPLE_CREATORS.map((c, i) => (
            <li
              key={c.handle}
              className={cn("grid grid-cols-[24px_1fr_auto] items-start gap-3 px-5 py-3.5", i > 0 && "border-t-[1.5px] border-[#DDD6C8]")}
            >
              <span className={cn(D, "text-2xl leading-7 text-[#0B6B45]")}>{i + 1}</span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-2 font-bold leading-7">
                  {c.name}
                  <span className="text-[13px] font-normal text-[#66625A]">{c.handle}</span>
                </p>
                <p className="text-[14px] leading-snug text-[#3B3832]">{c.about}</p>
                <p className={cn(M, "mt-1 text-[11px] text-[#66625A]")}>
                  {c.followers} followers · {c.rate} engagement rate
                </p>
              </div>
              <div className="text-right">
                <p className={cn(D, "text-[32px] leading-none tabular-nums")}>{c.eng}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#66625A]">avg engagement</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="border-t-2 border-[#111110] p-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#111110] bg-[#C7F2D9] px-4 py-3 text-[15px]">
            <span>
              <span className="font-bold">Hidden gem:</span> @porchloafpete, 6K followers, out-engaging accounts 70&times; bigger
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
          </div>
        </div>
      </div>
      <figcaption className={cn(M, "mt-4 text-[11px] text-[#66625A]")}>Top creators on a library profile. Example data; creators are made up.</figcaption>
    </figure>
  );
}
