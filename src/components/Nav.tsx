import Link from "next/link";
import { Mark } from "@/components/brand/Mark";
import { Wordmark } from "@/components/brand/Wordmark";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { NotificationBell } from "@/components/NotificationBell";
import type { DoerProfile, NotificationRow } from "@/lib/database.types";

// Preview builds may not have Supabase configured: show the signed-out nav
// instead of crashing every page.
const SUPABASE_CONFIGURED = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const menuLink = "block rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50 hover:text-ink";
const primary =
  "rounded-xl bg-cobalt px-4 py-2 font-semibold text-white transition-colors hover:bg-cobalt-dark";

export async function Nav() {
  let user: { id: string } | null = null;
  let doerProfile: DoerProfile | null = null;
  let notifications: NotificationRow[] = [];

  if (SUPABASE_CONFIGURED) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
    if (user) {
      const [{ data: doerData }, { data: notifData }] = await Promise.all([
        supabase.from("doer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      doerProfile = doerData as DoerProfile | null;
      notifications = (notifData as NotificationRow[]) ?? [];
    }
  }

  const isApprovedDoer = doerProfile?.status === "approved";

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="Doer home">
          <Mark variant="doer" className="h-8 w-8 shrink-0" />
          <Wordmark variant="doer" className="text-[26px] leading-none" />
        </Link>
        <div className="flex items-center gap-2 text-sm sm:gap-3">
          {user ? (
            <>
              <Link
                href={isApprovedDoer ? "/jobs" : "/dashboard"}
                className="hidden rounded-lg px-3 py-2 text-neutral-600 hover:text-ink sm:block"
              >
                {isApprovedDoer ? "My jobs" : "Dashboard"}
              </Link>
              <NotificationBell userId={user.id} initialNotifications={notifications} />
              {isApprovedDoer ? (
                <Link href="/pool" className={primary}>
                  Find jobs
                </Link>
              ) : (
                <Link href="/doer/apply" className={primary}>
                  {doerProfile ? "Application" : "Become a Doer"}
                </Link>
              )}
              <details className="group relative">
                <summary
                  className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-neutral-200 text-neutral-700 hover:border-neutral-300 [&::-webkit-details-marker]:hidden"
                  aria-label="Account menu"
                >
                  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
                    <path fill="currentColor" d="M3 5h14v1.5H3zM3 9.25h14v1.5H3zM3 13.5h14V15H3z" />
                  </svg>
                </summary>
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg">
                  <Link href="/dashboard" className={menuLink}>Dashboard</Link>
                  {isApprovedDoer && (
                    <>
                      <Link href="/pool" className={menuLink}>Job pool</Link>
                      <Link href="/jobs" className={menuLink}>My jobs</Link>
                      <Link href="/earnings" className={menuLink}>Earnings</Link>
                    </>
                  )}
                  <Link href="/profile" className={menuLink}>Profile</Link>
                  <Link href="/support" className={menuLink}>Support</Link>
                  <form action={signOut} className="mt-1 border-t border-neutral-100 pt-1">
                    <button className={`${menuLink} w-full text-left`}>Sign out</button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="rounded-lg px-3 py-2 text-neutral-600 hover:text-ink">
                Sign in
              </Link>
              <Link href="/sign-up" className={primary}>
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
