import { json, preflight, runAction, toFormData, savePushToken, removePushToken, deleteAccount } from "@/lib/mobile-api";
import { acceptTask, markEnRoute, markArrived, startTask, completeTask, cancelTask } from "@/app/tasks/actions";
import { setAvailability, updateProfile } from "@/app/profile/actions";
import { applyToBeDoer } from "@/app/doer/apply/actions";
import { startConnectOnboarding } from "@/app/doer/payouts/actions";
import { sendMessage } from "@/app/messages/actions";
import { markNotificationRead, markAllNotificationsRead } from "@/app/notifications/actions";

/**
 * POST /api/mobile/<action> — the Doer iPhone app's actions. Body is JSON
 * { taskId?, id?, fields? }, or multipart form data for complete-task (it
 * carries the completion photo). Each action is the website's own server
 * action.
 */
export const dynamic = "force-dynamic";

type Body = {
  taskId?: string;
  id?: string;
  fields?: Record<string, unknown>;
  token?: string;
  platform?: string;
  isAvailable?: boolean;
  form?: FormData;
};

const ACTIONS: Record<string, (b: Body) => Promise<unknown>> = {
  "accept-task": (b) => acceptTask(b.taskId!),
  "mark-en-route": (b) => markEnRoute(b.taskId!),
  "mark-arrived": (b) => markArrived(b.taskId!),
  "start-task": (b) => startTask(b.taskId!),
  "complete-task": (b) => completeTask(b.taskId!, b.form ?? toFormData(b.fields)),
  "cancel-task": (b) => cancelTask(b.taskId!, toFormData(b.fields)),
  "set-availability": (b) => setAvailability(!!b.isAvailable),
  "update-profile": (b) => updateProfile(undefined, toFormData(b.fields)),
  "apply": (b) => applyToBeDoer(undefined, toFormData(b.fields)),
  "start-payouts-setup": () => startConnectOnboarding(),
  "send-message": (b) => sendMessage(b.taskId!, toFormData(b.fields)),
  "mark-notification-read": (b) => markNotificationRead(b.id!),
  "mark-all-notifications-read": () => markAllNotificationsRead(),
  "push-token": (b) => savePushToken(String(b.token ?? ""), String(b.platform ?? "ios"), "doer"),
  "push-token-remove": (b) => removePushToken(String(b.token ?? "")),
  "delete-account": () => deleteAccount(),
};

const NEEDS_TASK = new Set([
  "accept-task", "mark-en-route", "mark-arrived", "start-task", "complete-task", "cancel-task", "send-message",
]);

async function readBody(request: Request): Promise<Body> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    const form = await request.formData();
    return { taskId: String(form.get("taskId") ?? "") || undefined, form };
  }
  return ((await request.json().catch(() => ({}))) ?? {}) as Body;
}

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const run = ACTIONS[action];
  if (!run) return json({ ok: false, error: "Unknown action." }, 404);
  if (!/^bearer\s+\S+/i.test(request.headers.get("authorization") ?? "")) {
    return json({ ok: false, error: "You must be signed in." }, 401);
  }
  const body = await readBody(request);
  if (NEEDS_TASK.has(action) && !body.taskId) return json({ ok: false, error: "Missing task." }, 400);

  const result = await runAction(() => run(body));
  return json(result, result.ok ? 200 : 400);
}

export function OPTIONS() {
  return preflight();
}
