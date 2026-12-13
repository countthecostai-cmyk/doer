import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getApplicant, verifyCertnSignature, type CertnApplicantRecord } from "@/lib/certn";
import { PROVIDER_MUTABLE_STAGES, stageFromCertn } from "@/lib/vetting";

/**
 * Certn status webhook. Set the webhook URL in Certn to
 * {NEXT_PUBLIC_SITE_URL}/api/certn/webhook and put its signing secret in
 * CERTN_WEBHOOK_SECRET.
 *
 * The payload is only used to learn WHICH applicant changed; the status is
 * re-read from Certn's API so a replayed or altered body can't clear anyone.
 * Admin review stages (needs_review onward) are never moved by the webhook.
 */
export async function POST(request: Request) {
  const secret = process.env.CERTN_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const raw = await request.text();
  if (!verifyCertnSignature(raw, request.headers.get("certn-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  let payload: CertnApplicantRecord & { applicant?: CertnApplicantRecord };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad body" }, { status: 400 });
  }

  const applicantId = payload.applicant?.id ?? payload.id;
  const applicationId = payload.application?.id ?? payload.applicant?.application?.id ?? null;
  if (!applicantId) return NextResponse.json({ ignored: true });

  const supabase = createServiceClient();
  // Ids go into a PostgREST filter, so accept plain id characters only.
  const ids = [applicantId, applicationId].filter(
    (v): v is string => typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v)
  );
  if (!ids.includes(applicantId)) return NextResponse.json({ ignored: true });
  const filter = ids
    .flatMap((id) => [`provider_applicant_id.eq.${id}`, `provider_application_id.eq.${id}`])
    .join(",");
  const { data: check } = await supabase
    .from("doer_background_checks")
    .select("id, status, provider_applicant_id")
    .or(filter)
    .maybeSingle();
  if (!check) return NextResponse.json({ ignored: true });

  let record: CertnApplicantRecord;
  try {
    record = await getApplicant(applicantId);
  } catch (err) {
    console.error("Certn re-read failed:", err);
    // 5xx so Certn retries.
    return NextResponse.json({ error: "lookup failed" }, { status: 502 });
  }

  const next = stageFromCertn(record);
  const patch: Record<string, unknown> = {
    provider_result: record.result ?? null,
    provider_report_status: record.report_status ?? null,
    provider_applicant_id: check.provider_applicant_id ?? applicantId,
  };
  if (PROVIDER_MUTABLE_STAGES.includes(check.status) && next !== check.status) {
    patch.status = next;
    if (next === "clear" || next === "needs_review") patch.completed_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("doer_background_checks")
    .update(patch)
    .eq("id", check.id)
    .eq("status", check.status);
  if (error) {
    console.error("Background check update failed:", error.message);
    return NextResponse.json({ error: "update failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
