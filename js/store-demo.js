// Demo store: same API as the Firebase store, but data lives in this browser (localStorage).
// Sessions are per-tab (sessionStorage) so you can test student / faculty / admin in different tabs.
import { todayStr, addDays, addMinutes, minutesOf, slotId, notificationsFor, isDnscEmail } from "./util.js";

const KEY = "consultease-demo-v1";
const SESS = "consultease-demo-session";
export const DEMO_PASSWORD = "Demo1234";
export const DEMO_ACCOUNTS = [
  { label: "Student", email: "student@dnsc.edu.ph" },
  { label: "Faculty", email: "prof.villanueva@dnsc.edu.ph" },
  { label: "Admin", email: "admin@dnsc.edu.ph" },
];

const uidOf = (email) => "u_" + email.toLowerCase().replace(/[^a-z0-9]/g, "_");
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function seed() {
  const db = { auth: {}, users: {}, roster: {}, slots: {}, appointments: {}, notifications: {} };
  const people = [
    { email: "admin@dnsc.edu.ph", name: "IC Office Admin", role: "admin", department: "Institute of Computing" },
    { email: "prof.villanueva@dnsc.edu.ph", name: "Prof. Andrea Villanueva", role: "faculty", department: "Institute of Computing", office: "IC Faculty Room 2" },
    { email: "engr.cabahug@dnsc.edu.ph", name: "Engr. Ramon Cabahug", role: "faculty", department: "Institute of Computing", office: "Networking Lab" },
    { email: "dr.sumalinog@dnsc.edu.ph", name: "Dr. Liza Sumalinog", role: "faculty", department: "Institute of Computing", office: "IC Faculty Room 5" },
  ];
  for (const p of people) {
    const uid = uidOf(p.email);
    db.auth[p.email] = { uid, name: p.name, password: DEMO_PASSWORD };
    db.roster[p.email] = { email: p.email, name: p.name, role: p.role, department: p.department, createdAt: Date.now() };
    db.users[uid] = { id: uid, uid, email: p.email, name: p.name, role: p.role, department: p.department, office: p.office || "", yearSection: "", active: true, createdAt: Date.now() };
  }
  const sid = uidOf("student@dnsc.edu.ph");
  db.auth["student@dnsc.edu.ph"] = { uid: sid, name: "Nath Quiber", password: DEMO_PASSWORD };
  db.users[sid] = { id: sid, uid: sid, email: "student@dnsc.edu.ph", name: "Nath Quiber", role: "student", department: "", office: "", yearSection: "BSIT-3F", active: true, createdAt: Date.now() };

  const blocks = {
    prof: [["09:00", "11:00", "in-person", "IC Faculty Room 2"], ["13:30", "15:00", "online", "Google Meet link sent after approval"]],
    engr: [["10:00", "12:00", "in-person", "Networking Lab"]],
    dr: [["08:30", "10:00", "in-person", "IC Faculty Room 5"], ["14:00", "16:00", "online", "Google Meet link sent after approval"]],
  };
  const facs = { prof: "prof.villanueva@dnsc.edu.ph", engr: "engr.cabahug@dnsc.edu.ph", dr: "dr.sumalinog@dnsc.edu.ph" };
  let added = 0;
  for (let i = 0; i < 12; i++) {
    const date = addDays(todayStr(), i);
    const dow = new Date(date + "T00:00").getDay();
    if (dow === 0 || dow === 6) continue;
    for (const k in facs) {
      if ((k === "engr" && dow % 2 === 0) || (k === "prof" && dow === 5)) continue;
      const u = db.users[uidOf(facs[k])];
      for (const [s, e, mode, loc] of blocks[k]) {
        for (let t = s; minutesOf(t) + 30 <= minutesOf(e); t = addMinutes(t, 30)) {
          const id = slotId(u.uid, date, t);
          db.slots[id] = { id, facultyId: u.uid, facultyName: u.name, date, start: t, end: addMinutes(t, 30), mode, location: loc, status: "open", bookedBy: null, appointmentId: null };
          added++;
        }
      }
    }
  }
  return db;
}

export function createStore() {
  let db;
  const load = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); if (r) return r; } catch {} return seed(); };
  db = load();
  const listeners = new Set();
  const authListeners = new Set();
  const emit = () => listeners.forEach((f) => f());
  const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); emit(); };
  if (!localStorage.getItem(KEY)) save();
  window.addEventListener("storage", (e) => { if (e.key === KEY) { db = load(); emit(); } });

  const watch = (fn, cb) => { const run = () => cb(fn()); listeners.add(run); run(); return () => listeners.delete(run); };
  const vals = (o) => Object.values(o).map((x) => ({ ...x }));
  const session = () => sessionStorage.getItem(SESS);
  const authUser = () => {
    const e = session(); const a = e && db.auth[e];
    return a ? { uid: a.uid, email: e, name: a.name, photoURL: "", emailVerified: true } : null;
  };
  const fireAuth = () => authListeners.forEach((f) => f(authUser()));
  const need = (cond, code) => { if (!cond) throw Object.assign(new Error(code), { code }); };

  const pushNotifs = (list, fromId) => {
    for (const n of list) { const id = n.id || rid(); db.notifications[id] = { ...n, id, fromId, read: false, createdAt: Date.now() }; }
  };

  return {
    mode: "demo",
    reset() { sessionStorage.removeItem(SESS); db = seed(); save(); fireAuth(); },

    onAuthChanged(cb) { authListeners.add(cb); setTimeout(() => cb(authUser()), 0); return () => authListeners.delete(cb); },
    async signInGoogle() { throw Object.assign(new Error("Google sign-in needs Firebase. In demo mode, use email and password."), { code: "demo" }); },
    async signInEmail(email, pw) {
      email = email.trim().toLowerCase();
      need(isDnscEmail(email), "domain");
      const a = db.auth[email];
      need(a, "auth/user-not-found"); need(a.password === pw, "auth/invalid-credential");
      sessionStorage.setItem(SESS, email); fireAuth();
    },
    async signUpEmail(name, email, pw) {
      email = email.trim().toLowerCase();
      need(isDnscEmail(email), "domain"); need(pw.length >= 8, "auth/weak-password"); need(!db.auth[email], "auth/email-already-in-use");
      db.auth[email] = { uid: uidOf(email), name, password: pw }; save();
      sessionStorage.setItem(SESS, email); fireAuth();
      return { needsVerification: false };
    },
    async resendVerification() {},
    async refreshAuth() { return authUser(); },
    async resetPassword(email) { need(isDnscEmail(email), "domain"); },
    async signOut() { sessionStorage.removeItem(SESS); fireAuth(); },

    async ensureProfile(au) {
      if (!db.users[au.uid]) {
        const r = db.roster[au.email];
        db.users[au.uid] = { id: au.uid, uid: au.uid, email: au.email, name: au.name || r?.name || au.email.split("@")[0], role: r ? r.role : "student", department: r?.department || "", office: "", yearSection: "", active: true, createdAt: Date.now() };
        save();
      }
      return { ...db.users[au.uid] };
    },
    watchProfile(uid, cb) { return watch(() => db.users[uid] && { ...db.users[uid] }, cb); },
    async updateProfile(uid, patch) { db.users[uid] = { ...db.users[uid], ...patch }; save(); },

    watchFaculty(cb) { return watch(() => vals(db.users).filter((u) => u.role === "faculty" && u.active !== false), cb); },
    watchSlots(cb) { return watch(() => vals(db.slots).filter((s) => s.date >= todayStr()), cb); },
    watchOwnSlots(fid, cb) { return watch(() => vals(db.slots).filter((s) => s.facultyId === fid), cb); },
    async createSlots(list) { for (const s of list) db.slots[s.id] = { ...s }; save(); },
    async deleteSlot(id) { need(db.slots[id]?.status !== "booked", "slot-booked"); delete db.slots[id]; save(); },
    async setSlotStatus(id, status) { db.slots[id].status = status; save(); },

    watchAppointments(profile, cb) {
      return watch(() => vals(db.appointments).filter((a) => profile.role === "admin" || (profile.role === "student" ? a.studentId === profile.uid : a.facultyId === profile.uid)), cb);
    },
    async bookSlot(slot, profile, { topic, notes }) {
      const s = db.slots[slot.id];
      need(s && s.status === "open", "slot-taken");
      const id = rid();
      const appt = { id, slotId: s.id, facultyId: s.facultyId, facultyName: s.facultyName, studentId: profile.uid, studentName: profile.name, studentEmail: profile.email, yearSection: profile.yearSection || "", date: s.date, start: s.start, end: s.end, mode: s.mode, location: s.location || "", topic, notes: notes || "", status: "pending", facultyNote: "", createdAt: Date.now(), updatedAt: Date.now() };
      s.status = "booked"; s.bookedBy = profile.uid; s.appointmentId = id;
      db.appointments[id] = appt;
      pushNotifs(notificationsFor("requested", appt), profile.uid);
      save(); return appt;
    },
    async updateAppointment(appt, status, { note = "", actor }) {
      const a = db.appointments[appt.id]; need(a, "not-found");
      a.status = status; a.updatedAt = Date.now();
      if (actor.role === "faculty") a.facultyNote = note || a.facultyNote;
      if (status === "cancelled") { a.cancelledBy = actor.role; a.cancelNote = note; }
      const s = db.slots[a.slotId];
      if (s) {
        if (status === "declined" || (status === "cancelled" && actor.role === "student")) { s.status = "open"; s.bookedBy = null; s.appointmentId = null; }
        else if (status === "cancelled") { s.status = "closed"; s.bookedBy = null; s.appointmentId = null; }
      }
      pushNotifs(notificationsFor(status, a, actor.role, note), actor.uid);
      save();
    },

    watchNotifications(uid, cb) { return watch(() => vals(db.notifications).filter((n) => n.userId === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, 40), cb); },
    async markRead(id) { if (db.notifications[id]) { db.notifications[id].read = true; save(); } },
    async markAllRead(uid) { for (const n of Object.values(db.notifications)) if (n.userId === uid) n.read = true; save(); },
    async notifySelf(uid, id, payload) { if (db.notifications[id]) return false; pushNotifs([{ ...payload, userId: uid, id }], uid); save(); return true; },

    // admin
    watchRoster(cb) { return watch(() => vals(db.roster), cb); },
    watchAllUsers(cb) { return watch(() => vals(db.users), cb); },
    watchAllAppointments(cb) { return watch(() => vals(db.appointments), cb); },
    async addRoster(entry, actor) {
      const email = entry.email.trim().toLowerCase();
      need(isDnscEmail(email), "domain");
      db.roster[email] = { email, name: entry.name, role: entry.role, department: entry.department, createdBy: actor.uid, createdAt: Date.now() };
      for (const u of Object.values(db.users)) if (u.email === email) { u.role = entry.role; u.department = entry.department; if (entry.name) u.name = entry.name; }
      save();
    },
    async removeRoster(email) {
      delete db.roster[email];
      for (const u of Object.values(db.users)) if (u.email === email) u.role = "student";
      save();
    },
    async setUserActive(uid, active) { db.users[uid].active = active; save(); },
  };
}
