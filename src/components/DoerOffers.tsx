"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { subscribeToTask, subscribeToTaskOffers } from "@/lib/realtime";
import { acceptCustomerCounter, declineOrWithdrawOffer, sendCounterOffer } from "@/app/tasks/offer-actions";
import { formatCents, MAX_COUNTER_ROUNDS, splitFee } from "@/lib/pricing";
import type { TaskOffer } from "@/lib/database.types";

/**
 * The Doer's side of a task's negotiation: the customer's offer, this
 * Doer's counter-offers and the customer's answers. A Doer sees only their
 * own thread (RLS and list_task_offers both scope it).
 */
export function DoerOffers({
  taskId,
  customerOfferCents,
  offers,
  canNegotiate,
  requesterName,
}: {
  taskId: string;
  customerOfferCents: number;
  offers: TaskOffer[];
  canNegotiate: boolean;
  requesterName: string;
}) {
  useLiveRefresh(taskId);
  const pending = offers.find((o) => o.status === "pending");
  const myCounters = offers.filter((o) => o.from_role === "doer").length;
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const [showCounter, setShowCounter] = useState(false);

  function run(fn: () => Promise<{ error?: string } | void>) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res && res.error) setError(res.error);
    });
  }

  // Floor for the Doer's next counter: above the customer's offer, and above
  // the customer's own counter-back when there is one.
  const lastCustomerCounter = [...offers].reverse().find((o) => o.from_role === "customer");
  const counterFloor = Math.max(customerOfferCents, lastCustomerCounter?.amount_cents ?? 0) + 1;
  const canCounter = canNegotiate && !pending && myCounters < MAX_COUNTER_ROUNDS;

  return (
    <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="text-neutral-500">{requesterName}&apos;s offer</span>
        <span className="text-right">
          <span className="block text-lg font-semibold">{formatCents(customerOfferCents)}</span>
          <span className="block text-xs text-neutral-500">
            you get {formatCents(splitFee(customerOfferCents).doerPayoutCents)}
          </span>
        </span>
      </div>

      {offers.length > 0 && (
        <ol className="space-y-1 border-t border-neutral-100 pt-3">
          {offers.map((o) => (
            <li key={o.id} className="flex items-start justify-between gap-3 text-sm">
              <span className="text-neutral-600">
                {o.from_role === "doer" ? "You asked" : `${requesterName} countered`}{" "}
                <span className="font-semibold text-neutral-900">{formatCents(o.amount_cents)}</span>
                <span className="text-xs text-neutral-500"> (you get {formatCents(splitFee(o.amount_cents).doerPayoutCents)})</span>
                {o.message ? <span className="block text-xs text-neutral-500">&ldquo;{o.message}&rdquo;</span> : null}
              </span>
              <span className="shrink-0 text-xs text-neutral-500">{STATUS_TEXT[o.status]}</span>
            </li>
          ))}
        </ol>
      )}

      {canNegotiate && pending?.from_role === "doer" && (
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>Waiting for {requesterName} to answer your counter.</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => declineOrWithdrawOffer(taskId, pending.id))}
            className="underline disabled:opacity-50"
          >
            Withdraw
          </button>
        </div>
      )}

      {canNegotiate && pending?.from_role === "customer" && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => acceptCustomerCounter(taskId, pending.id))}
            className="rounded-lg bg-cobalt px-4 py-2 text-sm font-semibold text-white hover:bg-cobalt-dark disabled:opacity-50"
          >
            Accept {formatCents(pending.amount_cents)}
          </button>
          {myCounters < MAX_COUNTER_ROUNDS && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowCounter((v) => !v)}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Counter
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => declineOrWithdrawOffer(taskId, pending.id))}
            className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-500 hover:text-neutral-800 disabled:opacity-50"
          >
            Decline
          </button>
        </div>
      )}

      {(canCounter || (showCounter && pending?.from_role === "customer")) &&
        (showCounter ? (
          <CounterForm
            taskId={taskId}
            min={counterFloor}
            roundsLeft={MAX_COUNTER_ROUNDS - myCounters}
            onDone={() => setShowCounter(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowCounter(true)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
          >
            Send a counter-offer
          </button>
        ))}

      {canNegotiate && !pending && myCounters >= MAX_COUNTER_ROUNDS && (
        <p className="text-xs text-neutral-500">
          You&apos;ve used all {MAX_COUNTER_ROUNDS} counter-offers on this task. You can still accept the offer above.
        </p>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

const STATUS_TEXT: Record<TaskOffer["status"], string> = {
  pending: "Waiting",
  accepted: "Accepted",
  declined: "Declined",
  countered: "Countered",
  withdrawn: "Withdrawn",
  expired: "Closed",
};

function CounterForm({
  taskId,
  min,
  roundsLeft,
  onDone,
}: {
  taskId: string;
  min: number;
  roundsLeft: number;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState("");
  const action = async (prev: { error?: string; ok?: boolean } | undefined, formData: FormData) => {
    const res = await sendCounterOffer(taskId, prev, formData);
    if (res.ok) onDone();
    return res;
  };
  const [state, formAction, pending] = useActionState(action, undefined);
  const cents = Math.round(Number(amount.replace(/[$,\s]/g, "")) * 100);
  const preview = Number.isFinite(cents) && cents >= min ? splitFee(cents).doerPayoutCents : null;

  return (
    <form action={formAction} className="space-y-2 rounded-lg bg-neutral-50 p-3">
      <label className="block text-xs font-medium text-neutral-700" htmlFor="counter-amount">
        Your price (at least {formatCents(min)}). {roundsLeft} counter{roundsLeft === 1 ? "" : "s"} left.
      </label>
      <div className="flex gap-2">
        <span className="self-center text-neutral-500">$</span>
        <input
          id="counter-amount"
          name="amount"
          inputMode="decimal"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-28 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? "Sending…" : "Send counter"}
        </button>
      </div>
      {preview !== null && <p className="text-xs text-neutral-500">You&apos;d get {formatCents(preview)} after Done&apos;s 15% fee.</p>}
      <input
        name="message"
        maxLength={500}
        placeholder="Why this price? (optional)"
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
      />
      <p className="text-[11px] text-neutral-500">Keep it on Done: don&apos;t share phone numbers or emails here.</p>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

/** Refresh the page when the task or its offers change. */
function useLiveRefresh(taskId: string) {
  const router = useRouter();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const supabase = createClient();
    const onChange = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => router.refresh(), 350);
    };
    const offTask = subscribeToTask(supabase, taskId, onChange);
    const offOffers = subscribeToTaskOffers(supabase, taskId, onChange);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      offTask();
      offOffers();
    };
  }, [taskId, router]);
}
