import type { Exhibition } from "./types";

// 저장한 전시(♥) 알림. 앱스토어 앱 안에서만 동작하고, 기기 안에 예약만 해 둔다(서버로 보내지 않음).

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

const HOUR = 10; // 아침 10시
const MAX = 60; // 아이폰은 앱 하나에 예약 알림 64개까지

/** 어떤 알림을 언제 보낼지: 여는 날, 끝나기 3일 전, 마지막 날 (지난 시각은 뺀다) */
export function planReminders(list: Exhibition[], now = new Date()): Reminder[] {
  const at = (ymd: string, minus = 0) => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(y, m - 1, d - minus, HOUR);
  };
  const out: Reminder[] = [];
  for (const x of list) {
    // 사흘보다 짧은 전시는 '3일 전'이 여는 날보다 빠르거나 같으니 뺀다
    if (at(x.endDate, 3) > at(x.startDate)) out.push({ id: x.id, at: at(x.endDate, 3), title: "3일 뒤 끝나는 전시가 있어요", body: `${x.title} · ${x.venue}` });
    if (x.startDate !== x.endDate) out.push({ id: x.id, at: at(x.startDate), title: "저장한 전시가 오늘 열려요", body: `${x.title} · ${x.venue}` });
    out.push({ id: x.id, at: at(x.endDate), title: x.startDate === x.endDate ? "저장한 전시가 오늘 하루 열려요" : "오늘이 마지막 날이에요", body: `${x.title} · ${x.venue}` });
  }
  return out.filter((r) => r.at > now).sort((a, b) => +a.at - +b.at).slice(0, MAX);
}

export function isStoreApp(): boolean {
  if (typeof window === "undefined") return false;
  return !!(window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
}

const plugin = async () => (await import("@capacitor/local-notifications")).LocalNotifications;

/** 처음 ♥를 누를 때 알림 허락을 묻는다 (이미 답했으면 다시 묻지 않음) */
export async function askReminderPermission(): Promise<boolean> {
  if (!isStoreApp()) return false;
  try {
    const p = await plugin();
    let s = (await p.checkPermissions()).display;
    if (s === "prompt" || s === "prompt-with-rationale") s = (await p.requestPermissions()).display;
    return s === "granted";
  } catch {
    return false;
  }
}

/** 예약을 지금 저장한 전시에 맞게 다시 만든다 */
export async function syncReminders(list: Exhibition[]): Promise<void> {
  if (!isStoreApp()) return;
  try {
    const p = await plugin();
    const { notifications: old } = await p.getPending();
    if (old.length) await p.cancel({ notifications: old.map(({ id }) => ({ id })) });
    if ((await p.checkPermissions()).display !== "granted") return;
    const plan = planReminders(list);
    if (plan.length) await p.schedule({ notifications: plan.map((r, i) => ({ id: i + 1, title: r.title, body: r.body, schedule: { at: r.at }, extra: { exhibitionId: r.id } })) });
  } catch {}
}

/** 알림을 눌러 앱이 열리면 그 전시를 연다 */
export function onReminderTap(open: (exhibitionId: string) => void): () => void {
  if (!isStoreApp()) return () => {};
  let off: (() => void) | null = null;
  let gone = false;
  plugin()
    .then((p) =>
      p.addListener("localNotificationActionPerformed", (a) => {
        const id = a.notification.extra?.exhibitionId;
        if (typeof id === "string") open(id);
      }),
    )
    .then((h) => {
      if (gone) h.remove();
      else off = () => h.remove();
    })
    .catch(() => {});
  return () => {
    gone = true;
    off?.();
  };
}
