"use client";

import { useActionState } from "react";
import { confirmTaskScope } from "@/app/legal/actions";
import { ProhibitedTasksList } from "@/components/ProhibitedTasksList";

/**
 * Before a Doer can accept a task or make an offer, they confirm they'll do
 * exactly what the Customer posted. The database records it with the task's
 * details (0021); the accept and offer buttons appear once it's saved.
 */
export function ConfirmScopeForm({ taskId }: { taskId: string }) {
  const [state, formAction, pending] = useActionState(confirmTaskScope.bind(null, taskId), undefined);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4">
      <label className="flex items-start gap-2 text-sm text-neutral-800">
        <input type="checkbox" name="scope_ack" required className="mt-1" />
        <span>
          I&apos;ll do only the task described above, as an independent contractor. Anything extra has to be agreed in
          the app first, and I won&apos;t do anything on Done&apos;s prohibited list. If the task itself is prohibited, I&apos;ll
          report it instead of taking it.
        </span>
      </label>
      <ProhibitedTasksList />
      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-cobalt px-4 py-2.5 text-sm font-medium text-white hover:bg-cobalt-dark disabled:opacity-50"
      >
        {pending ? "Saving…" : "Confirm task details"}
      </button>
    </form>
  );
}
