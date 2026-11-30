import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PoolList } from "@/components/PoolList";
import { doerTier, hasPriorityAccess, PRIORITY_WINDOW_MINUTES, REBOOK_OFFER_HOURS } from "@/lib/doer-tier";
import type { DoerProfile, Task, TaskType } from "@/lib/database.types";

export const dynamic = "force-dynamic";

type TaskWithType = Task & { task_types: Pick<TaskType, "name" | "slug"> | null };

export default async function PoolPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/pool");

  const { data: doerProfileData } = await supabase
    .from("doer_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  const doerProfile = doerProfileData as DoerProfile | null;

  if (doerProfile?.status !== "approved") {
    return (
      <div className="mx-auto max-w-lg px-6 py-10 text-center">
        <h1 className="mb-2 text-2xl font-semibold">Job pool</h1>
        <p className="mb-4 text-sm text-neutral-500">
          {doerProfile
            ? "Your Doer application needs to be approved before you can browse open tasks."
            : "Apply to become a Doer to browse open tasks."}
        </p>
        <Link href="/doer/apply" className="text-sm font-medium text-neutral-900 underline">
          {doerProfile ? "View application status" : "Apply to be a Doer"}
        </Link>
      </div>
    );
  }

  // RLS (tasks_select open-pool branch) already restricts this to approved,
  // non-suspended doers and to unclaimed matching tasks, and (0017) holds
  // back rebook offers for the chosen Doer and brand-new tasks for
  // priority Doers. No client filter needed or trusted here.
  const { data } = await supabase
    .from("tasks")
    .select("*, task_types(name, slug)")
    .eq("status", "matching")
    .is("doer_id", null)
    // Skip tasks past their 24-hour window: they're about to close.
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    // Done Plus members get priority matching: their tasks list first.
    .order("is_plus", { ascending: false })
    .order("created_at", { ascending: true });

  // Customers who rebooked this Doer come first.
  const tasks = ((data as TaskWithType[]) ?? []).slice().sort(
    (a, b) => Number(b.preferred_doer_id === user.id) - Number(a.preferred_doer_id === user.id)
  );
  const priority = hasPriorityAccess(
    doerTier(doerProfile.paid_jobs_count ?? 0, doerProfile.rating_avg != null ? Number(doerProfile.rating_avg) : null)
  );

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Job pool</h1>
        <p className="text-sm text-neutral-500">
          Every open task, Done Plus members first, then oldest first. Tap one to see details and accept it.
        </p>
        <p className="mt-2 text-xs text-neutral-500">
          {priority
            ? `Priority access: you see new jobs ${PRIORITY_WINDOW_MINUTES} minutes before other Doers.`
            : `Trusted and Top Doers see new jobs ${PRIORITY_WINDOW_MINUTES} minutes early. Paid jobs on Done get you there.`}{" "}
          Customers who rebook you get you first for {REBOOK_OFFER_HOURS} hours.
        </p>
      </div>
      <PoolList tasks={tasks} currentUserId={user.id} />
    </div>
  );
}
