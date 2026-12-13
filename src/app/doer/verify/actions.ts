"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getStripe } from "@/lib/stripe";
import { CertnNotConfiguredError, inviteApplicant } from "@/lib/certn";

/**
 * Starts (or resumes) the free Stripe Identity ID + selfie check. Done pays
 * for it. The session id is saved with the service client because the
 * vetting columns are locked to system/admin writes (0019); the Stripe
 * webhook in the Done app moves the status as Stripe reports results.
 */
export async function startIdentityCheck(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/doer/verify");

  const { data: profile } = await supabase
    .from("doer_profiles")
    .select("identity_verified, identity_status, identity_session_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile) redirect("/doer/apply");
  if (profile.identity_verified) redirect("/doer/verify");

  const stripe = getStripe();

  // Reuse an open session so a Doer who taps twice isn't charged twice.
  if (profile.identity_session_id) {
    const existing = await stripe.identity.verificationSessions
      .retrieve(profile.identity_session_id)
      .catch(() => null);
    if (existing?.status === "requires_input" && existing.url) redirect(existing.url);
    if (existing?.status === "processing") redirect("/doer/verify");
  }

  const session = await stripe.identity.verificationSessions.create({
    type: "document",
    options: {
      document: {
        require_live_capture: true,
        require_matching_selfie: true,
      },
    },
    metadata: { kind: "doer_identity", user_id: user.id },
    return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/doer/verify?identity=done`,
  });

  const service = createServiceClient();
  const { error } = await service
    .from("doer_profiles")
    .update({ identity_session_id: session.id, identity_status: "requires_input" })
    .eq("user_id", user.id)
    .neq("identity_status", "verified");
  if (error) throw new Error("We couldn't start your ID check. Please try again.");

  if (!session.url) throw new Error("Stripe didn't return an ID check link. Please try again.");
  redirect(session.url);
}

/**
 * Orders the full background check once the fee has been collected from
 * payouts. Claims the check atomically (ready_to_order -> invited) so a
 * double tap can't order twice, then asks Certn to email the Doer its
 * disclosure, consent and details form. If Certn refuses, the claim is undone.
 */
export async function startBackgroundCheck(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
  _prev: { error?: string; ok?: boolean } | undefined
): Promise<{ error?: string; ok?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  if (!user.email) return { error: "Add an email to your account first, so Certn can reach you." };

  const service = createServiceClient();
  const { data: claimed, error: claimErr } = await service
    .from("doer_background_checks")
    .update({ status: "invited", invited_at: new Date().toISOString() })
    .eq("doer_id", user.id)
    .eq("status", "ready_to_order")
    .select("id")
    .maybeSingle();
  if (claimErr) return { error: "We couldn't start your check. Please try again." };
  if (!claimed) return { error: "Your check isn't ready to start yet." };

  try {
    const invite = await inviteApplicant(user.email, `doer:${user.id}`);
    await service
      .from("doer_background_checks")
      .update({
        provider_application_id: invite.applicationId,
        provider_applicant_id: invite.applicantId,
      })
      .eq("id", claimed.id);
  } catch (err) {
    console.error("Certn invite failed:", err);
    await service
      .from("doer_background_checks")
      .update({ status: "ready_to_order", invited_at: null })
      .eq("id", claimed.id)
      .eq("status", "invited");
    return {
      error:
        err instanceof CertnNotConfiguredError
          ? "Background checks open soon. We'll let you know."
          : "Our check provider didn't respond. Please try again in a few minutes.",
    };
  }

  revalidatePath("/doer/verify");
  return { ok: true };
}
