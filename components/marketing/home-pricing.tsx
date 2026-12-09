"use client";

import Link from "next/link";
import { PricingTable, CTA_FEATURED, CTA_PLAIN } from "@/components/marketing/pricing-table";
import { PLANS } from "@/lib/plans";
import { planSignupHref } from "@/lib/launch";


/** Logged-out pricing: every option starts with creating an account (or, before launch, the waitlist). */
export function HomePricing() {
  return (
    <PricingTable
      renderCta={(id, _interval, featured) => (
        <Link href={planSignupHref(id)} className={featured ? CTA_FEATURED : CTA_PLAIN}>
          Choose {PLANS[id].name}
        </Link>
      )}
      snapshotCta={
        <Link href={planSignupHref("snapshot")} className={CTA_FEATURED}>
          Get your Snapshot
        </Link>
      }
    />
  );
}
