import { SETTINGS } from "./config.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const pad = (n) => String(n).padStart(2, "0");
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (date, time = "00:00") => new Date(`${date}T${time}`);
export const addDays = (date, n) => { const d = toDate(date); d.setDate(d.getDate() + n); return todayStr(d); };
export const addMinutes = (time, mins) => { const [h, m] = time.split(":").map(Number); const t = h * 60 + m + mins; return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`; };
export const minutesOf = (time) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };

export const fmtTime = (t) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`; };
export const fmtRange = (s, e) => `${fmtTime(s)} – ${fmtTime(e)}`;
export function fmtDay(date, long = false) {
  const t = todayStr();
  if (date === t) return "Today";
  if (date === addDays(t, 1)) return "Tomorrow";
  return toDate(date).toLocaleDateString("en-PH", long ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
}
export const fmtFull = (date) => toDate(date).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

export function relTime(ms) {
  if (!ms) return "";
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ms).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

export const isDnscEmail = (e) => new RegExp(`^[^\\s@]+@${SETTINGS.allowedDomain.replace(/\./g, "\\.")}$`, "i").test(String(e || "").trim());
export const firstName = (n) => (n || "").replace(/^(Prof\.|Dr\.|Engr\.|Mr\.|Ms\.|Mrs\.)\s*/i, "").split(/\s+/)[0] || "there";
export const initials = (n) => (n || "?").replace(/^(Prof\.|Dr\.|Engr\.|Mr\.|Ms\.|Mrs\.)\s*/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
export function avatar(name, size = "") {
  let h = 0; for (const c of name || "") h = (h * 31 + c.charCodeAt(0)) % 5;
  return `<span class="avatar a${h} ${size}" aria-hidden="true">${esc(initials(name))}</span>`;
}

export const slotId = (fid, date, start) => `${fid}_${date}_${start.replace(":", "")}`;
export const apptStart = (a) => toDate(a.date, a.start);
export const apptEnd = (a) => toDate(a.date, a.end);
export const isPast = (a) => apptEnd(a) < new Date();
export const overlaps = (a, b) => a.date === b.date && minutesOf(a.start) < minutesOf(b.end) && minutesOf(a.end) > minutesOf(b.start);

export const STATUS = {
  pending: { label: "Waiting for approval", cls: "warn" },
  confirmed: { label: "Confirmed", cls: "ok" },
  declined: { label: "Declined", cls: "bad" },
  cancelled: { label: "Cancelled", cls: "muted" },
  completed: { label: "Completed", cls: "done" },
  expired: { label: "Expired", cls: "muted" },
  ended: { label: "Ended", cls: "done" },
};
export function effectiveStatus(a) {
  if (a.status === "pending" && isPast(a)) return "expired";
  if (a.status === "confirmed" && isPast(a)) return "ended";
  return a.status;
}
export const isActiveUpcoming = (a) => (a.status === "pending" || a.status === "confirmed") && !isPast(a);

// Notification documents to create for an appointment event
export function notificationsFor(kind, a, actorRole, note) {
  const when = `${fmtDay(a.date)}, ${fmtRange(a.start, a.end)}`;
  const n = note ? ` Note: “${note}”` : "";
  const base = { apptId: a.id || "", type: kind };
  switch (kind) {
    case "requested": return [{ ...base, userId: a.facultyId, title: "New consultation request", message: `${a.studentName} (${a.yearSection || "BSIT"}) asked for ${when}. Topic: ${a.topic}.` }];
    case "confirmed": return [{ ...base, userId: a.studentId, title: "Appointment confirmed", message: `${a.facultyName} confirmed your consultation on ${when}.${n}` }];
    case "declined": return [{ ...base, userId: a.studentId, title: "Request declined", message: `${a.facultyName} couldn’t accept ${when}. You can book another slot.${n}` }];
    case "cancelled":
      return actorRole === "student"
        ? [{ ...base, userId: a.facultyId, title: "Appointment cancelled", message: `${a.studentName} cancelled ${when}. The slot is open again.${n}` }]
        : [{ ...base, userId: a.studentId, title: "Appointment cancelled", message: `${a.facultyName} cancelled your consultation on ${when}.${n}` }];
    case "completed": return [{ ...base, userId: a.studentId, title: "Consultation marked complete", message: `${a.facultyName} marked your ${when} consultation as complete.` }];
    default: return [];
  }
}

export function friendlyError(e) {
  const c = e?.code || e?.message || "";
  const map = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "No account found for that email. Create one first.",
    "auth/email-already-in-use": "That email already has an account. Try signing in instead.",
    "auth/weak-password": "Use a password with at least 8 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "Can’t reach the server. Check your internet connection.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
    "auth/unauthorized-domain": "This site’s address isn’t listed in Firebase Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed": "This sign-in method isn’t turned on in Firebase Authentication yet.",
    "permission-denied": "You don’t have permission to do that.",
    "slot-taken": "Someone just took that slot. Pick another one.",
    domain: `Only @${SETTINGS.allowedDomain} accounts can use ConsultEase.`,
    "account-disabled": "This account has been disabled. Contact the Institute of Computing office.",
  };
  for (const k in map) if (c.includes(k)) return map[k];
  if (c.includes("popup-closed") || c.includes("cancelled-popup")) return "";
  return e?.message || "Something went wrong. Please try again.";
}

export function downloadICS(a) {
  const f = (d, t) => `${d.replace(/-/g, "")}T${t.replace(":", "")}00`;
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ConsultEase//DNSC//EN", "BEGIN:VEVENT",
    `UID:${a.id}@consultease`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=Asia/Manila:${f(a.date, a.start)}`, `DTEND;TZID=Asia/Manila:${f(a.date, a.end)}`,
    `SUMMARY:Consultation – ${a.facultyName}`,
    `LOCATION:${(a.location || a.mode || "").replace(/[,;\n]/g, " ")}`,
    `DESCRIPTION:Topic: ${a.topic}`, "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Consultation soon", "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const el = Object.assign(document.createElement("a"), { href: url, download: "consultation.ics" });
  document.body.append(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
const ICONS = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.3-5 7-5s6.2 1.5 7 5M16 4.5a3.5 3.5 0 010 7M18 15c2.2.6 3.5 2.3 4 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
  logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/>',
  repeat: '<path d="M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500L18 18M18 6l-2.500 2.500M8.500 15.500L6 18"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19c2-4 5-7 9-9"/>',
  text: '<path d="M4 18l5-13 5 13M6 14h6M16 18l3-8 3 8M17 16h4"/>',
};
