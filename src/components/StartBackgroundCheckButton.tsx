"use client";

import { useActionState } from "react";
import { startBackgroundCheck } from "@/app/doer/verify/actions";

export function StartBackgroundCheckButton() {
  const [state, formAction, pending] = useActionState(startBackgroundCheck, undefined);

  if (state?.ok) {
    return (
      <p role="status" className="text-sm text-green-700">
        Done. Check your email for a message from Certn to finish your check.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-cobalt px-4 py-2.5 text-sm font-medium text-white hover:bg-cobalt-dark disabled:opacity-50"
      >
        {pending ? "Starting…" : "Start my background check"}
      </button>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
    </form>
  );
}
