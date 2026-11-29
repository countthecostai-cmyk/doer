"use client";

import { useActionState } from "react";
import { acceptTask } from "@/app/tasks/actions";
import { ProhibitedTasksList } from "@/components/ProhibitedTasksList";

/**
 * Accepting a task means agreeing to do exactly what the Customer posted.
 * The checkbox is recorded with the task's details by the database (0017).
 */
export function AcceptTaskForm({ taskId }: { taskId: string }) {
  const [state, formAction, pending] = useActionState(acceptTask.bind(null, taskId), undefined);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4">
      <label className="flex items-start gap-2 text-sm text-neutral-800">
        <input type="checkbox" name="scope_ack" required className="mt-1" />
        <span>
          I&apos;ll do only the task described above, as an independent contractor. Anything extra has to be agreed in
          the app first, and I won&apos;t do anything on Done&apos;s prohibited list. If the task itself is prohibited, I&apos;ll
          report it instead of accepting it.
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
        className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
      >
        {pending ? "Accepting…" : "Accept this task"}
      </button>
    </form>
  );
}
