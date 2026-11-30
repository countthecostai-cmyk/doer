import { createServiceClient } from "@/lib/supabase/service";

/**
 * Open jobs waiting for a Doer right now (the same filter as the job pool).
 * The home page is public and the pool is RLS-limited to approved Doers, so
 * this only returns a count, never task details. Null when it can't be read,
 * so the page hides the line.
 */
export async function getOpenJobCount(): Promise<number | null> {
  try {
    const service = createServiceClient();
    const { count, error } = await service
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("status", "matching")
      .is("doer_id", null)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}
