import Link from "next/link";
import {
  doerTier,
  hasPriorityAccess,
  nextTier,
  PRIORITY_WINDOW_MINUTES,
  TIER_LABELS,
  TIER_RULES,
} from "@/lib/doer-tier";
import type { DoerProfile } from "@/lib/database.types";

/**
 * A Doer's tier badge and what moves it. Only jobs paid through Done count
 * (paid_jobs_count, rating_avg; system-set in 0017).
 */
export function DoerTrustCard({ doerProfile }: { doerProfile: DoerProfile }) {
  const paidJobs = doerProfile.paid_jobs_count ?? 0;
  const rating = doerProfile.rating_avg != null ? Number(doerProfile.rating_avg) : null;
  const tier = doerTier(paidJobs, rating);
  const next = nextTier(paidJobs, rating);
  const priority = hasPriorityAccess(tier);
  const nextRule = next && next.tier !== "new" ? TIER_RULES[next.tier] : null;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-medium text-white">{TIER_LABELS[tier]}</span>
        <span className="text-neutral-600">
          {paidJobs} paid job{paidJobs === 1 ? "" : "s"}
          {doerProfile.rating_count > 0 && rating != null && ` · ⭐ ${rating.toFixed(1)} (${doerProfile.rating_count})`}
        </span>
      </div>
      <p className="mt-3 text-neutral-700">
        {priority
          ? `Priority access is on: you see new jobs ${PRIORITY_WINDOW_MINUTES} minutes before other Doers.`
          : next && nextRule
            ? `${next.jobsToGo > 0 ? `${next.jobsToGo} more paid job${next.jobsToGo === 1 ? "" : "s"}` : "Keep your rating up"} to reach ${TIER_LABELS[next.tier]}${nextRule.minRating ? ` (needs a ${nextRule.minRating}★ rating)` : ""}.${next.tier === "trusted" ? " Trusted Doers see new jobs first." : ""}`
            : null}
      </p>
      <p className="mt-2 text-xs text-neutral-500">
        Only jobs paid through Done count toward your rating, badge and priority access.{" "}
        <Link href="/guarantee" className="underline">
          Why
        </Link>
      </p>
    </div>
  );
}
