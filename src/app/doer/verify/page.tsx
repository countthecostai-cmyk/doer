import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getStripe } from "@/lib/stripe";
import { startIdentityCheck } from "./actions";
import { StartBackgroundCheckButton } from "@/components/StartBackgroundCheckButton";
import {
  RESTRICTED_JOBS_COPY,
  feeProgressPercent,
  formatCents,
  isFullCheckClear,
  syncIdentitySession,
  type BackgroundCheck,
  type DoerVettingProfile,
  type IdentityStatus,
} from "@/lib/vetting";

export const dynamic = "force-dynamic";

export default async function DoerVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ identity?: string }>;
}) {
  const { identity } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/doer/verify");

  const loadProfile = async () =>
    (
      await supabase
        .from("doer_profiles")
        .select(
          "user_id, status, identity_verified, identity_status, identity_session_id, registry_check_status, background_check_status"
        )
        .eq("user_id", user.id)
        .maybeSingle()
    ).data as DoerVettingProfile | null;

  let profile = await loadProfile();
  if (!profile) redirect("/doer/apply");

  // Back from Stripe: read the result now rather than waiting on the webhook.
  if (identity === "done" && profile.identity_session_id && !profile.identity_verified) {
    try {
      const session = await getStripe().identity.verificationSessions.retrieve(profile.identity_session_id);
      if (session.metadata?.user_id === user.id) {
        await syncIdentitySession(createServiceClient(), session);
        profile = (await loadProfile()) ?? profile;
      }
    } catch (err) {
      console.error("Couldn't read ID check result:", err);
    }
  }

  const { data: checkRow } = await supabase
    .from("doer_background_checks")
    .select("*")
    .eq("doer_id", user.id)
    .neq("status", "canceled")
    .maybeSingle();
  const check = checkRow as BackgroundCheck | null;

  return (
    <div className="mx-auto max-w-lg px-6 py-10">
      <h1 className="mb-1 text-2xl font-semibold">Your checks</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Starting is free. Pass the ID check and registry search to take jobs. The full background check is paid
        from your first earnings, never up front.
      </p>

      <ol className="space-y-4">
        <Step
          number={1}
          title="ID and selfie check"
          state={identityState(profile.identity_verified ? "verified" : profile.identity_status)}
        >
          {profile.identity_verified ? (
            <p>Your ID is verified.</p>
          ) : profile.identity_status === "processing" ? (
            <p>We&apos;re checking your ID now. This usually takes a few minutes.</p>
          ) : (
            <>
              <p className="mb-3">
                Take a photo of your driver&apos;s license or state ID and a quick selfie. It&apos;s free and takes about
                two minutes.
              </p>
              {profile.identity_status === "requires_input" && (
                <p className="mb-3 text-amber-700">Your last try didn&apos;t go through. You can try again.</p>
              )}
              <form action={startIdentityCheck}>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-cobalt px-4 py-2.5 text-sm font-medium text-white hover:bg-cobalt-dark"
                >
                  {profile.identity_status === "not_started" ? "Verify my ID" : "Try again"}
                </button>
              </form>
            </>
          )}
        </Step>

        <Step
          number={2}
          title="Sex offender registry search"
          state={
            profile.registry_check_status === "clear"
              ? "done"
              : profile.registry_check_status === "flagged"
                ? "problem"
                : "waiting"
          }
        >
          {profile.registry_check_status === "clear" ? (
            <p>Clear.</p>
          ) : profile.registry_check_status === "flagged" ? (
            <p>
              We need to talk to you about this search.{" "}
              <Link href="/support/new" className="underline">
                Contact support
              </Link>
              .
            </p>
          ) : (
            <p>Free. Our team runs this search after you apply, usually within a day.</p>
          )}
        </Step>

        <Step
          number={3}
          title="Full background check"
          state={
            isFullCheckClear(check?.status)
              ? "done"
              : check?.status === "not_eligible"
                ? "problem"
                : "waiting"
          }
        >
          <FullCheckBody check={check} />
        </Step>
      </ol>

      {!isFullCheckClear(check?.status) && (
        <p className="mt-6 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-600">
          Until your full check clears, you can take every job except {RESTRICTED_JOBS_COPY}.
        </p>
      )}

      <p className="mt-6 text-sm">
        <Link href="/doer/apply" className="text-neutral-500 underline hover:text-neutral-800">
          Back to your application
        </Link>
      </p>
    </div>
  );
}

function FullCheckBody({ check }: { check: BackgroundCheck | null }) {
  if (!check) {
    return <p>This starts once you&apos;re approved. The fee comes out of your first payouts.</p>;
  }

  switch (check.status) {
    case "collecting_fee": {
      const pct = feeProgressPercent(check);
      return (
        <>
          <p className="mb-3">
            The {formatCents(check.fee_cents)} fee comes out of your first payouts, a bit at a time. When it&apos;s
            covered, you can start your check here.
          </p>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-neutral-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label="Background check fee covered"
          >
            <div className="h-full bg-cobalt" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            {formatCents(check.collected_cents)} of {formatCents(check.fee_cents)} covered
          </p>
        </>
      );
    }
    case "ready_to_order":
      return (
        <>
          <p className="mb-3">
            Your fee is covered. Start your check and our partner Certn will email you a short form and consent.
          </p>
          <StartBackgroundCheckButton />
        </>
      );
    case "invited":
      return <p>Check your email for a message from Certn and fill in the form to continue.</p>;
    case "in_progress":
      return <p>Certn is running your check. Most finish within a few days.</p>;
    case "clear":
    case "cleared_after_review":
      return <p>Cleared. Every job type is open to you.</p>;
    case "needs_review":
    case "pre_adverse_sent":
      return <p>Your check is being reviewed. We&apos;ll email you about next steps.</p>;
    case "not_eligible":
      return <p>You can&apos;t take restricted jobs right now. We&apos;ve emailed you the details and your rights.</p>;
    default:
      return null;
  }
}

type StepState = "done" | "waiting" | "problem";

function identityState(s: IdentityStatus | "verified"): StepState {
  return s === "verified" ? "done" : s === "canceled" ? "problem" : "waiting";
}

function Step({
  number,
  title,
  state,
  children,
}: {
  number: number;
  title: string;
  state: StepState;
  children: React.ReactNode;
}) {
  const badge =
    state === "done"
      ? { text: "Done", tone: "bg-green-100 text-green-800" }
      : state === "problem"
        ? { text: "Needs attention", tone: "bg-red-100 text-red-800" }
        : { text: "To do", tone: "bg-neutral-100 text-neutral-700" };
  return (
    <li className="rounded-lg border border-neutral-200 bg-white p-5 text-sm text-neutral-700">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-medium text-neutral-900">
          {number}. {title}
        </h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.tone}`}>{badge.text}</span>
      </div>
      {children}
    </li>
  );
}
