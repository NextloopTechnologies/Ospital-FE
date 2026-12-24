// Pop-ups for notifications. The messages come from GET /notifications and are shown exactly as the backend wrote them.
// The header's NotificationPopover reads that list; actions ask it to read again through announceAction.
import { toast } from "sonner";

export type AlertItem = { id: string; message?: string | null; isRead?: boolean };

/**
 * Remembers which notifications were already there, so each new one pops up once. The first list only sets the starting
 * point: older unread notifications stay in the bell and do not pop up on every page load.
 */
export function createAlertTracker() {
  let seen: Set<string> | null = null;
  return (items: AlertItem[]) => {
    const fresh = seen ? items.filter((item) => !item.isRead && item.message && !seen!.has(item.id)) : [];
    seen ??= new Set();
    for (const item of items) seen.add(item.id);
    return fresh;
  };
}

let shown = 0;
let refresh: (() => Promise<unknown>) | null = null;

export function showAlerts(items: AlertItem[]) {
  // the id stops the same notification from appearing twice
  for (const item of items) toast.info(item.message, { id: `notification-${item.id}` });
  shown += items.length;
}

export function registerAlertRefresh(read: () => Promise<unknown>) {
  refresh = read;
  return () => {
    if (refresh === read) refresh = null;
  };
}

/**
 * Call after an action succeeded. Reads the notifications at once; if the backend sent one, that is the pop-up, and
 * `fallback` is shown only when it did not, so one action never gives two pop-ups.
 */
export async function announceAction(fallback?: string) {
  const before = shown;
  try {
    await refresh?.();
  } catch {
    // the fallback still tells the person the action worked
  }
  if (fallback && shown === before) toast.success(fallback);
}
