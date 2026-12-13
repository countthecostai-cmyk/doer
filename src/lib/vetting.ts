import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Doer vetting (migration 0019 in the Done repo).
 *
 * - Sign-up is free: a Stripe Identity ID + selfie check, and a sex offender
 *   registry search an admin runs. Both gate approval (enforced in the DB).
 * - Approved Doers can take every job except restricted ones (in-home, kids,
 *   seniors, pets left alone, driving people) until the full check clears.
 * - The full check fee is withheld from the Doer's first payouts (the Done
 *   app's Stripe webhook does that). Once collected, the Doer starts the
 *   Certn check here.
 */

export type IdentityStatus = "not_started" | "processing" | "requires_input" | "verified" | "canceled";
export type RegistryStatus = "not_started" | "clear" | "flagged";
export type BackgroundCheckStage =
  | "collecting_fee"
  | "ready_to_order"
  | "invited"
  | "in_progress"
  | "clear"
  | "needs_review"
  | "pre_adverse_sent"
  | "cleared_after_review"
  | "not_eligible"
  | "canceled";

export interface DoerVettingProfile {
  user_id: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  identity_verified: boolean;
  identity_status: IdentityStatus;
  identity_session_id: string | null;
  registry_check_status: RegistryStatus;
  background_check_status: "not_started" | "pending" | "clear" | "flagged";
}

export interface BackgroundCheck {
  id: string;
  doer_id: string;
  provider: string;
  provider_application_id: string | null;
  provider_applicant_id: string | null;
  fee_cents: number;
  collected_cents: number;
  status: BackgroundCheckStage;
  provider_result: string | null;
  provider_report_status: string | null;
  invited_at: string | null;
  completed_at: string | null;
}

export const RESTRICTED_JOBS_COPY =
  "in-home jobs, and jobs with kids, seniors, pets left alone, or driving people";

/** Whole-percent progress toward the background check fee, 0 to 100. */
export function feeProgressPercent(check: Pick<BackgroundCheck, "fee_cents" | "collected_cents">): number {
  if (check.fee_cents <= 0) return 100;
  return Math.max(0, Math.min(100, Math.floor((check.collected_cents / check.fee_cents) * 100)));
}

export function formatCents(cents: number): string {
  return `$${(Math.max(0, cents) / 100).toFixed(2)}`;
}

export function isFullCheckClear(stage: BackgroundCheckStage | undefined | null): boolean {
  return stage === "clear" || stage === "cleared_after_review";
}

export function identityStatusFromSession(status: Stripe.Identity.VerificationSession.Status): IdentityStatus {
  switch (status) {
    case "verified":
      return "verified";
    case "processing":
      return "processing";
    case "canceled":
      return "canceled";
    default:
      return "requires_input";
  }
}

/**
 * Keeps doer_profiles in step with a Stripe Identity session. Mirrors
 * syncIdentitySession in the Done app (which runs from the Stripe webhook);
 * change both together. Must be called with the service-role client.
 */
export async function syncIdentitySession(
  supabase: SupabaseClient,
  session: Stripe.Identity.VerificationSession
): Promise<IdentityStatus | null> {
  const userId = session.metadata?.user_id;
  if (!userId || session.metadata?.kind !== "doer_identity") return null;

  const status = identityStatusFromSession(session.status);
  const patch: Record<string, unknown> = { identity_status: status };
  if (status === "verified") {
    patch.identity_verified = true;
    patch.identity_verified_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("doer_profiles")
    .update(patch)
    .eq("user_id", userId)
    .eq("identity_session_id", session.id)
    .neq("identity_status", "verified");
  if (error) console.error("Identity status sync failed:", error.message);
  return status;
}

/**
 * Maps a Certn applicant record to our check stage. Only COMPLETE reports
 * with a cleared result count as clear; anything else complete goes to an
 * admin for review (the FCRA adverse-action steps run from Done Admin).
 */
export function stageFromCertn(record: {
  report_status?: string | null;
  result?: string | null;
  check_executions?: { status?: string | null }[] | null;
}): BackgroundCheckStage {
  const report = (record.report_status ?? "").toUpperCase();
  const result = (record.result ?? "").toUpperCase();
  if (report === "COMPLETE") {
    return result === "CLEARED" || result === "CLEAR" ? "clear" : "needs_review";
  }
  const waiting = (record.check_executions ?? []).some(
    (c) => (c.status ?? "").toUpperCase() === "WAITING_ON_CANDIDATE"
  );
  return waiting ? "invited" : "in_progress";
}

/** Stages Certn may still move the check out of; admin review stages are final for the webhook. */
export const PROVIDER_MUTABLE_STAGES: BackgroundCheckStage[] = ["invited", "in_progress"];
