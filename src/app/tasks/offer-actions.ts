"use server";

import { createClient } from "@/lib/supabase/server";
import { dollarsToCents } from "@/lib/pricing";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * Doer side of the offer flow (0018). The database functions hold every
 * rule (who may act, amount ranges, round limits) and return a
 * plain-language error; these actions pass the Doer's choice through.
 */

type Result = { error?: string; ok?: boolean };

function rpcError(error: { message?: string } | null): string {
  return error?.message?.trim() || "Something went wrong. Please try again.";
}

function refresh(taskId: string) {
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/pool");
  revalidatePath("/jobs");
}

/** Send a counter-offer: more than the customer's offer, with an optional note. */
export async function sendCounterOffer(taskId: string, _prev: Result | undefined, formData: FormData): Promise<Result> {
  const cents = dollarsToCents(String(formData.get("amount") ?? ""));
  if (!Number.isFinite(cents)) return { error: "Enter an amount in dollars, like 60 or 60.50." };
  const message = String(formData.get("message") ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("make_task_offer", {
    p_task_id: taskId,
    p_amount_cents: cents,
    p_message: message,
  });
  if (error) return { error: rpcError(error) };
  refresh(taskId);
  return { ok: true };
}

/** Take the customer's counter-back. Books the task to this Doer at that price. */
export async function acceptCustomerCounter(taskId: string, offerId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_task_offer", { p_offer_id: offerId });
  if (error) return { error: rpcError(error) };
  refresh(taskId);
  redirect(`/tasks/${taskId}`);
}

/** Decline the customer's counter-back, or withdraw this Doer's own counter. */
export async function declineOrWithdrawOffer(taskId: string, offerId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decline_task_offer", { p_offer_id: offerId });
  if (error) return { error: rpcError(error) };
  refresh(taskId);
  return { ok: true };
}
