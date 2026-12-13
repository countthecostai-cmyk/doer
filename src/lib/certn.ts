import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Certn API client (server-only). Docs: https://docs.certn.co/api
 *
 * Env:
 *   CERTN_API_BASE      https://api.certn.co (production) or https://demo-api.certn.co (demo)
 *   CERTN_CLIENT_ID     Partner tab -> API Keys
 *   CERTN_CLIENT_SECRET shown once when keys are refreshed
 *   CERTN_OWNER_ID      the Certn user the checks are ordered under
 *   CERTN_WEBHOOK_SECRET Partner-level webhook signing secret
 *   CERTN_CHECK_TIER    1, 2 or 3 (default 2: SSN trace, sex offender,
 *                       national + current-address county). 3 adds a full
 *                       7-year county history.
 *
 * Ordering uses Certn's invite flow: Certn emails the Doer, collects their
 * details and the FCRA disclosure and consent, then runs the searches.
 */

const DEFAULT_BASE = "https://api.certn.co";

export class CertnNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`Certn isn't set up yet (${missing} is missing).`);
  }
}

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new CertnNotConfiguredError(name);
  return v;
}

function baseUrl(): string {
  return (process.env.CERTN_API_BASE || DEFAULT_BASE).replace(/\/+$/, "");
}

export function certnCheckTier(): 1 | 2 | 3 {
  const t = Number(process.env.CERTN_CHECK_TIER ?? "2");
  return t === 1 || t === 3 ? t : 2;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const basic = Buffer.from(`${env("CERTN_CLIENT_ID")}:${env("CERTN_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(`${baseUrl()}/token/`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Certn sign-in failed (${res.status}).`);
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new Error("Certn sign-in returned no token.");
  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 36000) * 1000,
  };
  return cachedToken.value;
}

async function certnFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  return fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
}

export interface CertnInviteResult {
  applicationId: string;
  applicantId: string | null;
}

/** Emails the Doer Certn's invite to consent and submit their details. */
export async function inviteApplicant(email: string, tag: string): Promise<CertnInviteResult> {
  const tier = certnCheckTier();
  const res = await certnFetch("/api/v1/hr/applications/invite/", {
    method: "POST",
    body: JSON.stringify({
      email,
      owner_id: env("CERTN_OWNER_ID"),
      tag,
      [`request_us_criminal_record_check_tier_${tier}`]: true,
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`Certn didn't accept the order (${res.status}): ${detail}`);
  }
  const json = (await res.json()) as { id?: string; applicant?: { id?: string } };
  if (!json.id) throw new Error("Certn returned no application id.");
  return { applicationId: json.id, applicantId: json.applicant?.id ?? null };
}

export interface CertnApplicantRecord {
  id?: string;
  report_status?: string | null;
  result?: string | null;
  status?: string | null;
  check_executions?: { status?: string | null }[] | null;
  application?: { id?: string } | null;
}

export async function getApplicant(id: string): Promise<CertnApplicantRecord> {
  const res = await certnFetch(`/api/v1/hr/applicants/${encodeURIComponent(id)}/`);
  if (!res.ok) throw new Error(`Certn lookup failed (${res.status}).`);
  return (await res.json()) as CertnApplicantRecord;
}

/**
 * Verifies the `Certn-Signature` header: `t=<timestamp>,v1=<hex>[,v1=<hex>]`,
 * HMAC-SHA256 over `${t}.${rawBody}` with the webhook secret. Rejects
 * timestamps older than `toleranceSeconds`.
 */
export function verifyCertnSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300
): boolean {
  if (!header || !secret) return false;
  let timestamp: string | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.trim().split("=", 2);
    if (k === "t") timestamp = v ?? null;
    else if (k === "v1" && v) signatures.push(v);
  }
  if (!timestamp || signatures.length === 0) return false;
  const t = Number(timestamp);
  if (!Number.isFinite(t) || Math.abs(nowSeconds - t) > toleranceSeconds) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  return signatures.some((sig) => {
    if (!/^[0-9a-f]+$/i.test(sig)) return false;
    const given = Buffer.from(sig, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
