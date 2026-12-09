import type { Metadata } from "next";
import { LAUNCH_LABEL } from "@/lib/launch";

export const metadata: Metadata = {
  title: "Request early access · CulturePulse",
  description: `CulturePulse opens in ${LAUNCH_LABEL}. Join the early-access list to find the subcultures about to break out before anyone else.`,
};

export default function WaitlistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
