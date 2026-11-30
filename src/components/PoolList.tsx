"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { subscribeToOpenPool } from "@/lib/realtime";
import { STATUS_LABELS } from "@/lib/task-state-machine";
import { formatCents } from "@/lib/pricing";
import { SHOWCASE_TILES, unsplashUrl } from "@/lib/showcase";
import type { Task, TaskType } from "@/lib/database.types";

type TaskWithType = Task & { task_types: Pick<TaskType, "name" | "slug"> | null };

/**
 * Live-updating open job pool. The realtime channel is deliberately
 * unfiltered server-side (see subscribeToOpenPool) — RLS already restricts
 * what actually reaches this client, so any change event on `tasks` is a
 * cue to re-fetch the RLS-filtered, joined list from the server rather than
 * trying to patch a partial payload into shape client-side.
 */
export function PoolList({ tasks }: { tasks: TaskWithType[] }) {
  const router = useRouter();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const unsubscribe = subscribeToOpenPool(supabase, () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => router.refresh(), 400);
    });
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      unsubscribe();
    };
  }, [router]);

  if (tasks.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">
        No open tasks right now — check back soon. This list updates live.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {tasks.map((task, i) => {
        const tile = SHOWCASE_TILES.find((t) => t.taskTypeSlug === task.task_types?.slug);
        return (
          <li key={task.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <Link
              href={`/tasks/${task.id}`}
              className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-cobalt/40 hover:shadow-md"
            >
              {tile ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={unsplashUrl(tile.photo, 160)}
                  alt=""
                  loading="lazy"
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-lg font-bold text-cobalt" aria-hidden="true">
                  {(task.task_types?.name ?? task.title).charAt(0)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-neutral-900">
                  {task.task_types?.name ?? task.title}
                  {task.is_plus && (
                    <span className="ml-2 rounded-full bg-brand-amber/20 px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-amber-800">
                      Plus
                    </span>
                  )}
                </p>
                <p className="truncate text-sm text-neutral-500">{task.address}</p>
                <p className="text-xs text-neutral-500">{STATUS_LABELS[task.status]}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
                  {task.offer_cents != null ? `Offer ${formatCents(task.offer_cents, task.currency)} · you get` : "You get"}
                </p>
                <p className="text-base font-bold text-neutral-900">
                  {formatCents(task.doer_payout_cents, task.currency)}
                </p>
                <span className="mt-1 inline-block rounded-lg bg-cobalt px-3 py-1 text-xs font-semibold text-white">
                  View
                </span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
