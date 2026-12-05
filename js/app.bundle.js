(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // js/config.js
  var firebaseConfig, isFirebaseConfigured, SETTINGS;
  var init_config = __esm({
    "js/config.js"() {
      firebaseConfig = typeof window !== "undefined" && window.CONSULTEASE_FIREBASE || { apiKey: "PASTE_API_KEY" };
      isFirebaseConfigured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE");
      SETTINGS = {
        allowedDomain: "dnsc.edu.ph",
        // only emails ending in @dnsc.edu.ph can sign in
        minLeadMinutes: 30,
        // students can't book a slot starting sooner than this
        maxActiveBookings: 3,
        // pending + confirmed upcoming per student
        slotLengths: [15, 20, 30, 45, 60],
        topics: [
          "Capstone or thesis",
          "Grades or requirements",
          "Academic advising",
          "Project or code help",
          "Something else"
        ]
      };
    }
  });

  // js/util.js
  function fmtDay(date, long = false) {
    const t = todayStr();
    if (date === t) return "Today";
    if (date === addDays(t, 1)) return "Tomorrow";
    return toDate(date).toLocaleDateString("en-PH", long ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  }
  function relTime(ms) {
    if (!ms) return "";
    const s = Math.max(0, (Date.now() - ms) / 1e3);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return new Date(ms).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  }
  function avatar(name, size = "") {
    let h = 0;
    for (const c of name || "") h = (h * 31 + c.charCodeAt(0)) % 5;
    return `<span class="avatar a${h} ${size}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  function effectiveStatus(a) {
    if (a.status === "pending" && isPast(a)) return "expired";
    if (a.status === "confirmed" && isPast(a)) return "ended";
    return a.status;
  }
  function notificationsFor(kind, a, actorRole, note) {
    const when = `${fmtDay(a.date)}, ${fmtRange(a.start, a.end)}`;
    const n = note ? ` Note: \u201C${note}\u201D` : "";
    const base2 = { apptId: a.id || "", type: kind };
    switch (kind) {
      case "requested":
        return [{ ...base2, userId: a.facultyId, title: "New consultation request", message: `${a.studentName} (${a.yearSection || "BSIT"}) asked for ${when}. Topic: ${a.topic}.` }];
      case "confirmed":
        return [{ ...base2, userId: a.studentId, title: "Appointment confirmed", message: `${a.facultyName} confirmed your consultation on ${when}.${n}` }];
      case "declined":
        return [{ ...base2, userId: a.studentId, title: "Request declined", message: `${a.facultyName} couldn\u2019t accept ${when}. You can book another slot.${n}` }];
      case "cancelled":
        return actorRole === "student" ? [{ ...base2, userId: a.facultyId, title: "Appointment cancelled", message: `${a.studentName} cancelled ${when}. The slot is open again.${n}` }] : [{ ...base2, userId: a.studentId, title: "Appointment cancelled", message: `${a.facultyName} cancelled your consultation on ${when}.${n}` }];
      case "completed":
        return [{ ...base2, userId: a.studentId, title: "Consultation marked complete", message: `${a.facultyName} marked your ${when} consultation as complete.` }];
      default:
        return [];
    }
  }
  function friendlyError(e) {
    const c = e?.code || e?.message || "";
    const map = {
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/wrong-password": "Email or password is incorrect.",
      "auth/user-not-found": "No account found for that email. Create one first.",
      "auth/email-already-in-use": "That email already has an account. Try signing in instead.",
      "auth/weak-password": "Use a password with at least 8 characters.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "Can\u2019t reach the server. Check your internet connection.",
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
      "auth/unauthorized-domain": "This site\u2019s address isn\u2019t listed in Firebase Authentication \u2192 Settings \u2192 Authorized domains.",
      "auth/operation-not-allowed": "This sign-in method isn\u2019t turned on in Firebase Authentication yet.",
      "permission-denied": "You don\u2019t have permission to do that.",
      "slot-taken": "Someone just took that slot. Pick another one.",
      domain: `Only @${SETTINGS.allowedDomain} accounts can use ConsultEase.`,
      "account-disabled": "This account has been disabled. Contact the Institute of Computing office."
    };
    for (const k in map) if (c.includes(k)) return map[k];
    if (c.includes("popup-closed") || c.includes("cancelled-popup")) return "";
    return e?.message || "Something went wrong. Please try again.";
  }
  function downloadICS(a) {
    const f = (d, t) => `${d.replace(/-/g, "")}T${t.replace(":", "")}00`;
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//ConsultEase//DNSC//EN",
      "BEGIN:VEVENT",
      `UID:${a.id}@consultease`,
      `DTSTAMP:${(/* @__PURE__ */ new Date()).toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;TZID=Asia/Manila:${f(a.date, a.start)}`,
      `DTEND;TZID=Asia/Manila:${f(a.date, a.end)}`,
      `SUMMARY:Consultation \u2013 ${a.facultyName}`,
      `LOCATION:${(a.location || a.mode || "").replace(/[,;\n]/g, " ")}`,
      `DESCRIPTION:Topic: ${a.topic}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Consultation soon",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    const el = Object.assign(document.createElement("a"), { href: url, download: "consultation.ics" });
    document.body.append(el);
    el.click();
    el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  }
  var $, $$, esc, pad, todayStr, toDate, addDays, addMinutes, minutesOf, fmtTime, fmtRange, fmtFull, isDnscEmail, firstName, initials, slotId, apptStart, apptEnd, isPast, overlaps, STATUS, isActiveUpcoming, icon, ICONS;
  var init_util = __esm({
    "js/util.js"() {
      init_config();
      $ = (s, r = document) => r.querySelector(s);
      $$ = (s, r = document) => [...r.querySelectorAll(s)];
      esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
      pad = (n) => String(n).padStart(2, "0");
      todayStr = (d = /* @__PURE__ */ new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      toDate = (date, time = "00:00") => /* @__PURE__ */ new Date(`${date}T${time}`);
      addDays = (date, n) => {
        const d = toDate(date);
        d.setDate(d.getDate() + n);
        return todayStr(d);
      };
      addMinutes = (time, mins) => {
        const [h, m] = time.split(":").map(Number);
        const t = h * 60 + m + mins;
        return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`;
      };
      minutesOf = (time) => {
        const [h, m] = time.split(":").map(Number);
        return h * 60 + m;
      };
      fmtTime = (t) => {
        const [h, m] = t.split(":").map(Number);
        return `${(h + 11) % 12 + 1}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
      };
      fmtRange = (s, e) => `${fmtTime(s)} \u2013 ${fmtTime(e)}`;
      fmtFull = (date) => toDate(date).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
      isDnscEmail = (e) => new RegExp(`^[^\\s@]+@${SETTINGS.allowedDomain.replace(/\./g, "\\.")}$`, "i").test(String(e || "").trim());
      firstName = (n) => (n || "").replace(/^(Prof\.|Dr\.|Engr\.|Mr\.|Ms\.|Mrs\.)\s*/i, "").split(/\s+/)[0] || "there";
      initials = (n) => (n || "?").replace(/^(Prof\.|Dr\.|Engr\.|Mr\.|Ms\.|Mrs\.)\s*/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
      slotId = (fid, date, start) => `${fid}_${date}_${start.replace(":", "")}`;
      apptStart = (a) => toDate(a.date, a.start);
      apptEnd = (a) => toDate(a.date, a.end);
      isPast = (a) => apptEnd(a) < /* @__PURE__ */ new Date();
      overlaps = (a, b) => a.date === b.date && minutesOf(a.start) < minutesOf(b.end) && minutesOf(a.end) > minutesOf(b.start);
      STATUS = {
        pending: { label: "Waiting for approval", cls: "warn" },
        confirmed: { label: "Confirmed", cls: "ok" },
        declined: { label: "Declined", cls: "bad" },
        cancelled: { label: "Cancelled", cls: "muted" },
        completed: { label: "Completed", cls: "done" },
        expired: { label: "Expired", cls: "muted" },
        ended: { label: "Ended", cls: "done" }
      };
      isActiveUpcoming = (a) => (a.status === "pending" || a.status === "confirmed") && !isPast(a);
      icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
      ICONS = {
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
        text: '<path d="M4 18l5-13 5 13M6 14h6M16 18l3-8 3 8M17 16h4"/>'
      };
    }
  });

  // js/store-demo.js
  var store_demo_exports = {};
  __export(store_demo_exports, {
    DEMO_ACCOUNTS: () => DEMO_ACCOUNTS,
    DEMO_PASSWORD: () => DEMO_PASSWORD,
    createStore: () => createStore
  });
  function seed() {
    const db = { auth: {}, users: {}, roster: {}, slots: {}, appointments: {}, notifications: {} };
    const people = [
      { email: "admin@dnsc.edu.ph", name: "IC Office Admin", role: "admin", department: "Institute of Computing" },
      { email: "prof.villanueva@dnsc.edu.ph", name: "Prof. Andrea Villanueva", role: "faculty", department: "Institute of Computing", office: "IC Faculty Room 2" },
      { email: "engr.cabahug@dnsc.edu.ph", name: "Engr. Ramon Cabahug", role: "faculty", department: "Institute of Computing", office: "Networking Lab" },
      { email: "dr.sumalinog@dnsc.edu.ph", name: "Dr. Liza Sumalinog", role: "faculty", department: "Institute of Computing", office: "IC Faculty Room 5" }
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
      dr: [["08:30", "10:00", "in-person", "IC Faculty Room 5"], ["14:00", "16:00", "online", "Google Meet link sent after approval"]]
    };
    const facs = { prof: "prof.villanueva@dnsc.edu.ph", engr: "engr.cabahug@dnsc.edu.ph", dr: "dr.sumalinog@dnsc.edu.ph" };
    let added = 0;
    for (let i = 0; i < 12; i++) {
      const date = addDays(todayStr(), i);
      const dow = (/* @__PURE__ */ new Date(date + "T00:00")).getDay();
      if (dow === 0 || dow === 6) continue;
      for (const k in facs) {
        if (k === "engr" && dow % 2 === 0 || k === "prof" && dow === 5) continue;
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
  function createStore() {
    let db;
    const load = () => {
      try {
        const r = JSON.parse(localStorage.getItem(KEY));
        if (r) return r;
      } catch {
      }
      return seed();
    };
    db = load();
    const listeners = /* @__PURE__ */ new Set();
    const authListeners = /* @__PURE__ */ new Set();
    const emit = () => listeners.forEach((f) => f());
    const save = () => {
      localStorage.setItem(KEY, JSON.stringify(db));
      emit();
    };
    if (!localStorage.getItem(KEY)) save();
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) {
        db = load();
        emit();
      }
    });
    const watch = (fn, cb) => {
      const run = () => cb(fn());
      listeners.add(run);
      run();
      return () => listeners.delete(run);
    };
    const vals = (o) => Object.values(o).map((x) => ({ ...x }));
    const session = () => sessionStorage.getItem(SESS);
    const authUser = () => {
      const e = session();
      const a = e && db.auth[e];
      return a ? { uid: a.uid, email: e, name: a.name, photoURL: "", emailVerified: true } : null;
    };
    const fireAuth = () => authListeners.forEach((f) => f(authUser()));
    const need = (cond, code) => {
      if (!cond) throw Object.assign(new Error(code), { code });
    };
    const pushNotifs = (list, fromId) => {
      for (const n of list) {
        const id = n.id || rid();
        db.notifications[id] = { ...n, id, fromId, read: false, createdAt: Date.now() };
      }
    };
    return {
      mode: "demo",
      reset() {
        sessionStorage.removeItem(SESS);
        db = seed();
        save();
        fireAuth();
      },
      onAuthChanged(cb) {
        authListeners.add(cb);
        setTimeout(() => cb(authUser()), 0);
        return () => authListeners.delete(cb);
      },
      async signInGoogle() {
        throw Object.assign(new Error("Google sign-in needs Firebase. In demo mode, use email and password."), { code: "demo" });
      },
      async signInEmail(email, pw) {
        email = email.trim().toLowerCase();
        need(isDnscEmail(email), "domain");
        const a = db.auth[email];
        need(a, "auth/user-not-found");
        need(a.password === pw, "auth/invalid-credential");
        sessionStorage.setItem(SESS, email);
        fireAuth();
      },
      async signUpEmail(name, email, pw) {
        email = email.trim().toLowerCase();
        need(isDnscEmail(email), "domain");
        need(pw.length >= 8, "auth/weak-password");
        need(!db.auth[email], "auth/email-already-in-use");
        db.auth[email] = { uid: uidOf(email), name, password: pw };
        save();
        sessionStorage.setItem(SESS, email);
        fireAuth();
        return { needsVerification: false };
      },
      async resendVerification() {
      },
      async refreshAuth() {
        return authUser();
      },
      async resetPassword(email) {
        need(isDnscEmail(email), "domain");
      },
      async signOut() {
        sessionStorage.removeItem(SESS);
        fireAuth();
      },
      async ensureProfile(au) {
        if (!db.users[au.uid]) {
          const r = db.roster[au.email];
          db.users[au.uid] = { id: au.uid, uid: au.uid, email: au.email, name: au.name || r?.name || au.email.split("@")[0], role: r ? r.role : "student", department: r?.department || "", office: "", yearSection: "", active: true, createdAt: Date.now() };
          save();
        }
        return { ...db.users[au.uid] };
      },
      watchProfile(uid, cb) {
        return watch(() => db.users[uid] && { ...db.users[uid] }, cb);
      },
      async updateProfile(uid, patch) {
        db.users[uid] = { ...db.users[uid], ...patch };
        save();
      },
      watchFaculty(cb) {
        return watch(() => vals(db.users).filter((u) => u.role === "faculty" && u.active !== false), cb);
      },
      watchSlots(cb) {
        return watch(() => vals(db.slots).filter((s) => s.date >= todayStr()), cb);
      },
      watchOwnSlots(fid, cb) {
        return watch(() => vals(db.slots).filter((s) => s.facultyId === fid), cb);
      },
      async createSlots(list) {
        for (const s of list) db.slots[s.id] = { ...s };
        save();
      },
      async deleteSlot(id) {
        need(db.slots[id]?.status !== "booked", "slot-booked");
        delete db.slots[id];
        save();
      },
      async setSlotStatus(id, status) {
        db.slots[id].status = status;
        save();
      },
      watchAppointments(profile, cb) {
        return watch(() => vals(db.appointments).filter((a) => profile.role === "admin" || (profile.role === "student" ? a.studentId === profile.uid : a.facultyId === profile.uid)), cb);
      },
      async bookSlot(slot, profile, { topic, notes }) {
        const s = db.slots[slot.id];
        need(s && s.status === "open", "slot-taken");
        const id = rid();
        const appt = { id, slotId: s.id, facultyId: s.facultyId, facultyName: s.facultyName, studentId: profile.uid, studentName: profile.name, studentEmail: profile.email, yearSection: profile.yearSection || "", date: s.date, start: s.start, end: s.end, mode: s.mode, location: s.location || "", topic, notes: notes || "", status: "pending", facultyNote: "", createdAt: Date.now(), updatedAt: Date.now() };
        s.status = "booked";
        s.bookedBy = profile.uid;
        s.appointmentId = id;
        db.appointments[id] = appt;
        pushNotifs(notificationsFor("requested", appt), profile.uid);
        save();
        return appt;
      },
      async updateAppointment(appt, status, { note = "", actor }) {
        const a = db.appointments[appt.id];
        need(a, "not-found");
        a.status = status;
        a.updatedAt = Date.now();
        if (actor.role === "faculty") a.facultyNote = note || a.facultyNote;
        if (status === "cancelled") {
          a.cancelledBy = actor.role;
          a.cancelNote = note;
        }
        const s = db.slots[a.slotId];
        if (s) {
          if (status === "declined" || status === "cancelled" && actor.role === "student") {
            s.status = "open";
            s.bookedBy = null;
            s.appointmentId = null;
          } else if (status === "cancelled") {
            s.status = "closed";
            s.bookedBy = null;
            s.appointmentId = null;
          }
        }
        pushNotifs(notificationsFor(status, a, actor.role, note), actor.uid);
        save();
      },
      watchNotifications(uid, cb) {
        return watch(() => vals(db.notifications).filter((n) => n.userId === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, 40), cb);
      },
      async markRead(id) {
        if (db.notifications[id]) {
          db.notifications[id].read = true;
          save();
        }
      },
      async markAllRead(uid) {
        for (const n of Object.values(db.notifications)) if (n.userId === uid) n.read = true;
        save();
      },
      async notifySelf(uid, id, payload) {
        if (db.notifications[id]) return false;
        pushNotifs([{ ...payload, userId: uid, id }], uid);
        save();
        return true;
      },
      // admin
      watchRoster(cb) {
        return watch(() => vals(db.roster), cb);
      },
      watchAllUsers(cb) {
        return watch(() => vals(db.users), cb);
      },
      watchAllAppointments(cb) {
        return watch(() => vals(db.appointments), cb);
      },
      async addRoster(entry, actor) {
        const email = entry.email.trim().toLowerCase();
        need(isDnscEmail(email), "domain");
        db.roster[email] = { email, name: entry.name, role: entry.role, department: entry.department, createdBy: actor.uid, createdAt: Date.now() };
        for (const u of Object.values(db.users)) if (u.email === email) {
          u.role = entry.role;
          u.department = entry.department;
          if (entry.name) u.name = entry.name;
        }
        save();
      },
      async removeRoster(email) {
        delete db.roster[email];
        for (const u of Object.values(db.users)) if (u.email === email) u.role = "student";
        save();
      },
      async setUserActive(uid, active) {
        db.users[uid].active = active;
        save();
      }
    };
  }
  var KEY, SESS, DEMO_PASSWORD, DEMO_ACCOUNTS, uidOf, rid;
  var init_store_demo = __esm({
    "js/store-demo.js"() {
      init_util();
      KEY = "consultease-demo-v1";
      SESS = "consultease-demo-session";
      DEMO_PASSWORD = "Demo1234";
      DEMO_ACCOUNTS = [
        { label: "Student", email: "student@dnsc.edu.ph" },
        { label: "Faculty", email: "prof.villanueva@dnsc.edu.ph" },
        { label: "Admin", email: "admin@dnsc.edu.ph" }
      ];
      uidOf = (email) => "u_" + email.toLowerCase().replace(/[^a-z0-9]/g, "_");
      rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    }
  });

  // js/store-firebase.js
  var store_firebase_exports = {};
  __export(store_firebase_exports, {
    createStore: () => createStore2
  });
  async function createStore2(config) {
    const [{ initializeApp }, A, F] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js")
    ]);
    const app = initializeApp(config);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    const { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, onSnapshot, writeBatch, runTransaction, serverTimestamp } = F;
    const ms = (v) => v && typeof v.toMillis === "function" ? v.toMillis() : v;
    const fromDoc = (d) => {
      const o = { id: d.id, ...d.data({ serverTimestamps: "estimate" }) };
      for (const k of ["createdAt", "updatedAt", "lastLoginAt"]) if (k in o) o[k] = ms(o[k]);
      return o;
    };
    const watchQuery = (q, cb, map = (x) => x) => onSnapshot(q, (snap) => cb(map(snap.docs.map(fromDoc))), (err) => console.error("Firestore listen error:", err));
    const mapUser = (u) => ({ uid: u.uid, email: (u.email || "").toLowerCase(), name: u.displayName || "", photoURL: u.photoURL || "", emailVerified: u.emailVerified });
    const need = (cond, code) => {
      if (!cond) throw Object.assign(new Error(code), { code });
    };
    return {
      mode: "firebase",
      // ── Authentication ──────────────────────────────
      onAuthChanged: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? mapUser(u) : null)),
      async signInGoogle() {
        const provider = new A.GoogleAuthProvider();
        provider.setCustomParameters({ hd: SETTINGS.allowedDomain, prompt: "select_account" });
        const cred = await A.signInWithPopup(auth, provider);
        if (!isDnscEmail(cred.user.email)) {
          await A.signOut(auth);
          throw Object.assign(new Error("domain"), { code: "domain" });
        }
      },
      async signInEmail(email, pw) {
        need(isDnscEmail(email), "domain");
        await A.signInWithEmailAndPassword(auth, email.trim(), pw);
      },
      async signUpEmail(name, email, pw) {
        need(isDnscEmail(email), "domain");
        const cred = await A.createUserWithEmailAndPassword(auth, email.trim(), pw);
        await A.updateProfile(cred.user, { displayName: name });
        await A.sendEmailVerification(cred.user);
        return { needsVerification: true };
      },
      async resendVerification() {
        if (auth.currentUser) await A.sendEmailVerification(auth.currentUser);
      },
      async refreshAuth() {
        if (!auth.currentUser) return null;
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true);
        return mapUser(auth.currentUser);
      },
      async resetPassword(email) {
        need(isDnscEmail(email), "domain");
        await A.sendPasswordResetEmail(auth, email.trim());
      },
      signOut: () => A.signOut(auth),
      // ── Profiles ────────────────────────────────────
      async ensureProfile(au) {
        const ref = doc(db, "users", au.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) return fromDoc(snap);
        let role = "student", r = null;
        const rs = await getDoc(doc(db, "roster", au.email));
        if (rs.exists()) {
          r = rs.data();
          role = r.role;
        }
        const profile = {
          uid: au.uid,
          email: au.email,
          name: au.name || r?.name || au.email.split("@")[0],
          role,
          active: true,
          department: r?.department || "",
          office: "",
          yearSection: "",
          photoURL: au.photoURL || "",
          createdAt: serverTimestamp()
        };
        await setDoc(ref, profile);
        return { id: au.uid, ...profile, createdAt: Date.now() };
      },
      watchProfile: (uid, cb) => onSnapshot(doc(db, "users", uid), (d) => cb(d.exists() ? fromDoc(d) : null)),
      updateProfile: (uid, patch) => updateDoc(doc(db, "users", uid), patch),
      // ── Faculty & slots ─────────────────────────────
      watchFaculty: (cb) => watchQuery(query(collection(db, "users"), where("role", "==", "faculty")), cb, (l) => l.filter((u) => u.active !== false)),
      watchSlots: (cb) => watchQuery(query(collection(db, "slots"), where("date", ">=", todayStr())), cb),
      watchOwnSlots: (fid, cb) => watchQuery(query(collection(db, "slots"), where("facultyId", "==", fid)), cb),
      async createSlots(list) {
        for (let i = 0; i < list.length; i += 400) {
          const b = writeBatch(db);
          for (const s of list.slice(i, i + 400)) {
            const { id, ...rest } = s;
            b.set(doc(db, "slots", id), rest);
          }
          await b.commit();
        }
      },
      deleteSlot: (id) => deleteDoc(doc(db, "slots", id)),
      setSlotStatus: (id, status) => updateDoc(doc(db, "slots", id), { status }),
      // ── Appointments ────────────────────────────────
      watchAppointments(profile, cb) {
        const col = collection(db, "appointments");
        const q = profile.role === "admin" ? col : query(col, where(profile.role === "student" ? "studentId" : "facultyId", "==", profile.uid));
        return watchQuery(q, cb);
      },
      async bookSlot(slot, profile, { topic, notes }) {
        const slotRef = doc(db, "slots", slot.id);
        const apptRef = doc(collection(db, "appointments"));
        const appt = {
          slotId: slot.id,
          facultyId: slot.facultyId,
          facultyName: slot.facultyName,
          studentId: profile.uid,
          studentName: profile.name,
          studentEmail: profile.email,
          yearSection: profile.yearSection || "",
          date: slot.date,
          start: slot.start,
          end: slot.end,
          mode: slot.mode,
          location: slot.location || "",
          topic,
          notes: notes || "",
          status: "pending",
          facultyNote: ""
        };
        await runTransaction(db, async (tx) => {
          const s = await tx.get(slotRef);
          if (!s.exists() || s.data().status !== "open") throw Object.assign(new Error("slot-taken"), { code: "slot-taken" });
          tx.update(slotRef, { status: "booked", bookedBy: profile.uid, appointmentId: apptRef.id });
          tx.set(apptRef, { ...appt, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          for (const n of notificationsFor("requested", { ...appt, id: apptRef.id }))
            tx.set(doc(collection(db, "notifications")), { ...n, fromId: profile.uid, read: false, createdAt: serverTimestamp() });
        });
        return { id: apptRef.id, ...appt };
      },
      async updateAppointment(appt, status, { note = "", actor }) {
        const b = writeBatch(db);
        const patch = { status, updatedAt: serverTimestamp() };
        if (actor.role === "faculty" && note) patch.facultyNote = note;
        if (status === "cancelled") {
          patch.cancelledBy = actor.role;
          patch.cancelNote = note;
        }
        b.update(doc(db, "appointments", appt.id), patch);
        const slotRef = doc(db, "slots", appt.slotId);
        if (status === "declined" || status === "cancelled" && actor.role === "student") b.update(slotRef, { status: "open", bookedBy: null, appointmentId: null });
        else if (status === "cancelled") b.update(slotRef, { status: "closed", bookedBy: null, appointmentId: null });
        for (const n of notificationsFor(status, appt, actor.role, note))
          b.set(doc(collection(db, "notifications")), { ...n, fromId: actor.uid, read: false, createdAt: serverTimestamp() });
        await b.commit();
      },
      // ── Notifications ───────────────────────────────
      watchNotifications: (uid, cb) => watchQuery(query(collection(db, "notifications"), where("userId", "==", uid)), cb, (l) => l.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 40)),
      markRead: (id) => updateDoc(doc(db, "notifications", id), { read: true }),
      async markAllRead(uid) {
        const snap = await getDocs(query(collection(db, "notifications"), where("userId", "==", uid), where("read", "==", false)));
        const b = writeBatch(db);
        snap.docs.forEach((d) => b.update(d.ref, { read: true }));
        await b.commit();
      },
      async notifySelf(uid, id, payload) {
        const ref = doc(db, "notifications", id);
        if ((await getDoc(ref)).exists()) return false;
        await setDoc(ref, { ...payload, userId: uid, fromId: uid, read: false, createdAt: serverTimestamp() });
        return true;
      },
      // ── Admin ───────────────────────────────────────
      watchRoster: (cb) => watchQuery(collection(db, "roster"), cb),
      watchAllUsers: (cb) => watchQuery(collection(db, "users"), cb),
      watchAllAppointments: (cb) => watchQuery(collection(db, "appointments"), cb),
      async addRoster(entry, actor) {
        const email = entry.email.trim().toLowerCase();
        need(isDnscEmail(email), "domain");
        await setDoc(doc(db, "roster", email), { email, name: entry.name, role: entry.role, department: entry.department, createdBy: actor.uid, createdAt: serverTimestamp() });
        const existing = await getDocs(query(collection(db, "users"), where("email", "==", email)));
        for (const d of existing.docs) await updateDoc(d.ref, { role: entry.role, department: entry.department });
      },
      async removeRoster(email) {
        await deleteDoc(doc(db, "roster", email));
        const existing = await getDocs(query(collection(db, "users"), where("email", "==", email)));
        for (const d of existing.docs) await updateDoc(d.ref, { role: "student" });
      },
      setUserActive: (uid, active) => updateDoc(doc(db, "users", uid), { active })
    };
  }
  var V, base;
  var init_store_firebase = __esm({
    "js/store-firebase.js"() {
      init_util();
      init_config();
      V = "10.14.1";
      base = `https://www.gstatic.com/firebasejs/${V}/`;
    }
  });

  // js/app.js
  init_config();
  init_util();

  // js/ui.js
  init_util();
  function toast(message, tone = "info") {
    if (!message) return;
    const host = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = `toast ${tone}`;
    el.innerHTML = `${icon(tone === "error" ? "x" : "check")}<span>${esc(message)}</span>`;
    host.append(el);
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 250);
    }, tone === "error" ? 6e3 : 3800);
  }
  function modal({ title, body, footer: footer2 = "", setup, wide = false }) {
    const el = document.createElement("dialog");
    el.className = "modal" + (wide ? " wide" : "");
    el.setAttribute("aria-labelledby", "modal-title");
    el.innerHTML = `
    <div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>
      <button type="button" class="icon-btn" data-close aria-label="Close">${icon("x")}</button></div>
    <div class="modal-body">${body}</div>
    ${footer2 ? `<div class="modal-foot">${footer2}</div>` : ""}`;
    document.body.append(el);
    const close = () => el.close();
    el.addEventListener("close", () => el.remove());
    el.addEventListener("click", (e) => {
      if (e.target === el || e.target.closest("[data-close]")) close();
    });
    el.showModal();
    setup?.(el, close);
    return { el, close };
  }
  function confirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Keep it", tone = "primary", noteLabel = "" }) {
    return new Promise((resolve) => {
      let result = null;
      const { el } = modal({
        title,
        body: `<p>${esc(message)}</p>${noteLabel ? `<div class="field"><label for="cd-note">${esc(noteLabel)}</label><textarea id="cd-note" rows="3" maxlength="240"></textarea></div>` : ""}`,
        footer: `<button type="button" class="btn btn-ghost" data-close>${esc(cancelLabel)}</button><button type="button" class="btn btn-${tone}" data-ok>${esc(confirmLabel)}</button>`,
        setup(el2, close) {
          el2.querySelector("[data-ok]").addEventListener("click", () => {
            result = { note: el2.querySelector("#cd-note")?.value.trim() || "" };
            close();
          });
        }
      });
      el.addEventListener("close", () => resolve(result));
    });
  }

  // js/views-public.js
  init_util();
  init_config();
  var BOARD = [
    ["Mon", ["9:00", "9:30", "10:00"], [1]],
    ["Tue", ["1:30", "2:00", "2:30"], []],
    ["Wed", ["9:00", "10:30", "11:00"], [0]],
    ["Thu", ["1:30", "2:00", "2:30"], [2]],
    ["Fri", ["9:30", "10:00", "10:30"], []]
  ];
  function landingView({ main: main2 }) {
    main2.innerHTML = `
  <section class="hero">
    <svg class="hero-lines" viewBox="0 0 800 600" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" stroke-width="1.2">
      <path d="M-20 520C150 430 250 560 420 470S690 360 840 430"/><path d="M-20 470C150 380 250 510 420 420S690 310 840 380"/><path d="M-20 420C150 330 250 460 420 370S690 260 840 330"/><path d="M-20 370C150 280 250 410 420 320S690 210 840 280"/><path d="M-20 320C150 230 250 360 420 270S690 160 840 230"/></g></svg>
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <h1>See when your instructor is free before you walk over.</h1>
        <p class="lead">ConsultEase lets BSIT students at Davao del Norte State College book consultation slots with Institute of Computing faculty, and keeps both sides updated.</p>
        <div class="cta-row"><a class="btn btn-light btn-lg" href="#/auth">Sign in with your DNSC email</a><a class="btn btn-outline-light btn-lg" href="#/auth?mode=signup">Create a student account</a></div>
        <p class="fine">${icon("shield")}Only @${esc(SETTINGS.allowedDomain)} accounts. Faculty accounts are set up by the admin.</p>
      </div>
      <div class="board-wrap">
        <div class="board" role="group" aria-labelledby="board-title">
          <div class="board-head"><h2 id="board-title">A week of consultation hours</h2><span class="badge muted">Sample, try it</span></div>
          <div class="board-grid">${BOARD.map(([d, times, taken]) => `
            <div class="board-col"><span class="board-day">${d}</span>
            ${times.map((t, i) => taken.includes(i) ? `<span class="pill taken" aria-label="${d} ${t} taken">${t}</span>` : `<button type="button" class="pill open" aria-pressed="false" data-day="${d}" data-time="${t}">${t}</button>`).join("")}</div>`).join("")}</div>
          <div class="board-foot"><ul class="legend"><li><span class="swatch open"></span>Open</li><li><span class="swatch req"></span>Your request</li><li><span class="swatch taken"></span>Taken</li></ul>
            <p id="board-msg" aria-live="polite">Pick an open slot to see what happens.</p></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="wrap">
      <h2 class="section-title">How it works</h2>
      <div class="tabs" role="tablist" aria-label="Choose your role">
        <button role="tab" id="tab-s" aria-selected="true" aria-controls="steps-s" class="tab">I\u2019m a student</button>
        <button role="tab" id="tab-f" aria-selected="false" aria-controls="steps-f" class="tab" tabindex="-1">I\u2019m faculty</button>
      </div>
      <ol class="steps" id="steps-s" role="tabpanel" aria-labelledby="tab-s">
        <li><h3>Sign in with your DNSC email</h3><p>Use your @${esc(SETTINGS.allowedDomain)} address with Google, or create a password. Tell us your year and section once.</p></li>
        <li><h3>Choose a faculty member and a slot</h3><p>See who is free this week, filter by day or by online/in-person, and request the time that works. Add a topic so your instructor can prepare.</p></li>
        <li><h3>Get the answer in the app</h3><p>You\u2019re notified when your request is confirmed or declined, and reminded before the consultation. Cancel anytime and the slot opens up for others.</p></li>
      </ol>
      <ol class="steps" id="steps-f" role="tabpanel" aria-labelledby="tab-f" hidden>
        <li><h3>Sign in with the email the admin registered</h3><p>Faculty access is assigned by the Institute of Computing admin, so no one can sign up as faculty on their own.</p></li>
        <li><h3>Publish your consultation hours</h3><p>Add a single date, or repeat a weekly schedule for several weeks. Choose slot length, room or meeting link, and online or in-person.</p></li>
        <li><h3>Confirm or decline requests</h3><p>Requests land on your home screen with the student\u2019s topic. One tap confirms and notifies them. Students can add confirmed visits to their calendar.</p></li>
      </ol>
    </div>
  </section>

  <section class="section alt">
    <div class="wrap split">
      <div><h2 class="section-title">Everything the scope calls for, in one place</h2><p class="muted-lg">Built for the six modules of the DNSC consultation process, and designed to be quick to use on a phone between classes.</p></div>
      <ul class="feature-list">
        ${[
      ["shield", "Sign-in that fits the campus", "Only verified @dnsc.edu.ph accounts get in. Roles are enforced on the server, not just on screen."],
      ["clock", "Faculty availability", "Publish one-off or weekly slots, close a slot, or remove it. Booked slots are protected."],
      ["search", "Booking without guesswork", "Open slots only, with an \u201Cavailable now\u201D marker for faculty who are in a consultation window."],
      ["list", "Appointment management", "Confirm, decline, or cancel with an optional note. Status is always visible to both sides."],
      ["bell", "Notifications and reminders", "Instant updates for every booking change, plus reminders a day and an hour before."],
      ["calendar", "Consultation history", "Review past and upcoming consultations, and export confirmed ones to your calendar."]
    ].map(([i, t, d]) => `<li>${icon(i)}<div><h3>${t}</h3><p>${d}</p></div></li>`).join("")}
      </ul>
    </div>
  </section>

  <section class="section" id="rules">
    <div class="wrap rules">
      <div><h2 class="section-title">Who can join</h2></div>
      <div class="rules-body">
        <p><strong>BSIT students and Institute of Computing faculty only.</strong> An account needs a verified email ending in @${esc(SETTINGS.allowedDomain)}. Anything else is rejected at sign-in and again by the database.</p>
        <p><strong>Faculty accounts come from the admin.</strong> The admin registers a faculty email. When that person signs in, they become faculty. Everyone else starts as a student and can\u2019t change their own role.</p>
      </div>
    </div>
  </section>

  <section class="section alt" id="faq">
    <div class="wrap faq-wrap">
      <h2 class="section-title">Questions</h2>
      <div class="faq">
        ${[
      ["I\u2019m faculty. Why can\u2019t I sign up as faculty?", "Faculty access is assigned by the admin so students can\u2019t grant it to themselves. Ask the admin to register your DNSC email, then sign in."],
      ["Do I need a Gmail account?", `You need a DNSC address ending in @${SETTINGS.allowedDomain}. If your school email is a Google account, \u201CContinue with Google\u201D is the fastest way in. Otherwise create a password and verify your email.`],
      ["Can I cancel a booking?", "Yes. Cancel from your Appointments page. Your faculty member is notified and the slot opens again."],
      ["What happens after I request a slot?", "The slot is held for you while the faculty member reviews it. You\u2019ll see \u201CWaiting for approval\u201D until they confirm or decline."],
      ["Does it cost anything?", "No. ConsultEase runs on free tiers of Firebase services."]
    ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}
      </div>
    </div>
  </section>

  <section class="section cta-band"><div class="wrap cta-inner"><div><h2>Ready to book your next consultation?</h2><p>It takes about a minute to get started.</p></div><a class="btn btn-light btn-lg" href="#/auth">Get started</a></div></section>`;
    const msg = $("#board-msg", main2);
    $$(".pill.open", main2).forEach((b) => b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") === "true";
      $$(".pill.open[aria-pressed=true]", main2).forEach((o) => {
        o.setAttribute("aria-pressed", "false");
        o.classList.remove("req");
      });
      if (!on) {
        b.setAttribute("aria-pressed", "true");
        b.classList.add("req");
        msg.textContent = `Requested ${b.dataset.day} at ${b.dataset.time}. Your instructor gets a notification and replies in the app.`;
      } else msg.textContent = "Request withdrawn. The slot is open again.";
    }));
    const tabs = $$("[role=tab]", main2);
    const pick = (t) => tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute("aria-selected", on);
      x.tabIndex = on ? 0 : -1;
      $("#" + x.getAttribute("aria-controls"), main2).hidden = !on;
    });
    tabs.forEach((t) => {
      t.addEventListener("click", () => pick(t));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const n = tabs[(tabs.indexOf(t) + 1) % tabs.length];
          pick(n);
          n.focus();
        }
      });
    });
  }
  function authView({ main: main2, store, params, notice }) {
    let mode = params.get("mode") === "signup" ? "signup" : "signin";
    const demo = store.mode === "demo";
    let demoAccounts = [], pw = "";
    if (demo) Promise.resolve().then(() => (init_store_demo(), store_demo_exports)).then((m) => {
      demoAccounts = m.DEMO_ACCOUNTS;
      pw = m.DEMO_PASSWORD;
      draw();
    });
    main2.innerHTML = `<div class="auth"><aside class="auth-side"><div><h2>Consultations, scheduled.</h2>
      <p>Book time with Institute of Computing faculty, or publish your consultation hours, in a few taps.</p></div>
      <p class="fine">${icon("shield")}Access is limited to @${esc(SETTINGS.allowedDomain)} accounts.</p></aside>
    <div class="auth-card" id="auth-card"></div></div>`;
    const card = $("#auth-card", main2);
    function draw() {
      const su = mode === "signup";
      card.innerHTML = `
      <h1>${su ? "Create your student account" : "Welcome back"}</h1>
      <p class="muted">${su ? "For BSIT students. Faculty accounts are assigned by the admin; sign in with the email they registered." : "Sign in with your DNSC email."}</p>
      <div id="auth-error" class="alert error" role="alert" ${notice ? "" : "hidden"}>${esc(notice || "")}</div>
      ${demo ? `<div class="demo-hint"><p><strong>Try the demo.</strong> Pick a role, then Sign in. Password: <code>${esc(pw)}</code></p>
        <div class="chip-row">${demoAccounts.map((a) => `<button type="button" class="chip" data-demo="${esc(a.email)}">${esc(a.label)}</button>`).join("")}</div></div>` : `
      <button type="button" class="btn btn-google btn-block" id="google"><svg viewBox="0 0 24 24" class="ic g" aria-hidden="true"><path fill="#4285F4" d="M22 12.200c0-.7-.1-1.400-.2-2H12v3.900h5.600a4.800 4.800 0 01-2.100 3.100v2.600h3.400c2-1.800 3.100-4.500 3.100-7.600z"/><path fill="#34A853" d="M12 22c2.800 0 5.200-.9 6.900-2.500l-3.400-2.600c-.9.600-2.100 1-3.500 1-2.700 0-5-1.800-5.800-4.300H2.700v2.700A10 10 0 0012 22z"/><path fill="#FBBC05" d="M6.200 13.600a6 6 0 010-3.800V7.100H2.700a10 10 0 000 9.200z"/><path fill="#EA4335" d="M12 5.900c1.500 0 2.900.5 4 1.600l3-3A10 10 0 002.700 7.100l3.500 2.700C7 7.700 9.300 5.900 12 5.900z"/></svg>Continue with Google</button>
      <div class="or"><span>or use email and password</span></div>`}
      <form id="auth-form" novalidate>
        ${su ? `<div class="field"><label for="a-name">Full name</label><input id="a-name" autocomplete="name" required placeholder="Juan Dela Cruz"></div>` : ""}
        <div class="field"><label for="a-email">DNSC email</label>
          <input id="a-email" type="email" autocomplete="email" required placeholder="yourname@${esc(SETTINGS.allowedDomain)}" aria-describedby="a-email-msg">
          <p id="a-email-msg" class="hint">Must end in @${esc(SETTINGS.allowedDomain)}</p></div>
        <div class="field"><label for="a-pw">Password</label>
          <div class="pw"><input id="a-pw" type="password" autocomplete="${su ? "new-password" : "current-password"}" required minlength="8" aria-describedby="a-pw-msg"><button type="button" class="icon-btn" id="pw-toggle" aria-label="Show password" aria-pressed="false">${icon("eye")}</button></div>
          <p id="a-pw-msg" class="hint">${su ? "At least 8 characters." : `<button type="button" class="link-btn" id="forgot">Forgot password?</button>`}</p></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit" id="submit">${su ? "Create account" : "Sign in"}</button>
      </form>
      <p class="switch">${su ? `Already have an account? <a href="#/auth" id="sw">Sign in</a>` : `New student? <a href="#/auth?mode=signup" id="sw">Create an account</a>`}</p>`;
      wire(su);
    }
    function showError(m) {
      const el = $("#auth-error", card);
      if (!m) {
        el.hidden = true;
        return;
      }
      el.textContent = m;
      el.hidden = false;
    }
    function wire(su) {
      const email = $("#a-email", card), msg = $("#a-email-msg", card), form = $("#auth-form", card), submit = $("#submit", card);
      const checkEmail = (final) => {
        const v = email.value.trim(), ok = isDnscEmail(v);
        const bad = v && !ok && (final || v.includes("@"));
        email.setAttribute("aria-invalid", bad ? "true" : "false");
        msg.classList.toggle("bad", !!bad);
        msg.textContent = bad ? `That isn\u2019t a DNSC address. Use one ending in @${SETTINGS.allowedDomain}.` : `Must end in @${SETTINGS.allowedDomain}`;
        return ok;
      };
      email.addEventListener("input", () => checkEmail(false));
      email.addEventListener("blur", () => checkEmail(true));
      $("#sw", card).addEventListener("click", (e) => {
        e.preventDefault();
        mode = su ? "signin" : "signup";
        history.replaceState(null, "", mode === "signup" ? "#/auth?mode=signup" : "#/auth");
        notice = "";
        draw();
        $("h1", card).tabIndex = -1;
        $("h1", card).focus();
      });
      $("#pw-toggle", card).addEventListener("click", (e) => {
        const p = $("#a-pw", card), show = p.type === "password";
        p.type = show ? "text" : "password";
        e.currentTarget.setAttribute("aria-pressed", show);
        e.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
      $$("[data-demo]", card).forEach((b) => b.addEventListener("click", () => {
        email.value = b.dataset.demo;
        $("#a-pw", card).value = pw;
        checkEmail(true);
      }));
      $("#google", card)?.addEventListener("click", async () => {
        showError("");
        try {
          await store.signInGoogle();
        } catch (e) {
          showError(friendlyError(e));
        }
      });
      $("#forgot", card)?.addEventListener("click", async () => {
        if (!checkEmail(true) || !email.value) {
          showError("Enter your DNSC email first, then choose Forgot password.");
          email.focus();
          return;
        }
        try {
          await store.resetPassword(email.value);
          showError("");
          toast("If that account exists, a reset link is on its way.");
        } catch (e) {
          showError(friendlyError(e));
        }
      });
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        showError("");
        const name = $("#a-name", card)?.value.trim(), pwv = $("#a-pw", card).value;
        if (su && !name) {
          showError("Enter your full name.");
          $("#a-name", card).focus();
          return;
        }
        if (!checkEmail(true) || !email.value) {
          showError(`Use your DNSC email ending in @${SETTINGS.allowedDomain}.`);
          email.focus();
          return;
        }
        if (pwv.length < 8) {
          showError("Use a password with at least 8 characters.");
          $("#a-pw", card).focus();
          return;
        }
        submit.disabled = true;
        submit.textContent = su ? "Creating account\u2026" : "Signing in\u2026";
        try {
          su ? await store.signUpEmail(name, email.value, pwv) : await store.signInEmail(email.value, pwv);
        } catch (err) {
          showError(friendlyError(err));
          submit.disabled = false;
          submit.textContent = su ? "Create account" : "Sign in";
        }
      });
    }
    draw();
  }
  function verifyView({ main: main2, store, state }) {
    main2.innerHTML = `<div class="auth-single"><div class="auth-card">
    <h1>Check your inbox</h1>
    <p>We sent a verification link to <strong>${esc(state.authUser.email)}</strong>. Open it, then come back here.</p>
    <div id="v-msg" class="alert" hidden role="status"></div>
    <div class="stack"><button class="btn btn-primary btn-block" id="v-check">I\u2019ve verified my email</button>
    <button class="btn btn-ghost btn-block" id="v-resend">Send the link again</button>
    <button class="link-btn" id="v-out">Use a different account</button></div></div></div>`;
    const say = (m, tone = "") => {
      const el = $("#v-msg", main2);
      el.hidden = false;
      el.className = `alert ${tone}`;
      el.textContent = m;
    };
    $("#v-check", main2).onclick = async () => {
      try {
        const u = await store.refreshAuth();
        if (u?.emailVerified) location.reload();
        else say("Not verified yet. Open the link in the email, then try again.", "error");
      } catch (e) {
        say(friendlyError(e), "error");
      }
    };
    $("#v-resend", main2).onclick = async () => {
      try {
        await store.resendVerification();
        say("Sent. It can take a minute, and check your spam folder.");
      } catch (e) {
        say(friendlyError(e), "error");
      }
    };
    $("#v-out", main2).onclick = () => store.signOut();
  }
  function disabledView({ main: main2, store }) {
    main2.innerHTML = `<div class="auth-single"><div class="auth-card"><h1>This account is disabled</h1><p>Contact the Institute of Computing office if you think this is a mistake.</p><button class="btn btn-primary" id="d-out">Sign out</button></div></div>`;
    $("#d-out", main2).onclick = () => store.signOut();
  }

  // js/views-shared.js
  init_util();
  function apptCard(a, role, { actions = true } = {}) {
    const st = effectiveStatus(a), meta = STATUS[st];
    const who = role === "student" ? a.facultyName : role === "faculty" ? a.studentName : `${a.studentName} with ${a.facultyName}`;
    const d = toDate(a.date);
    const where = a.mode === "online" ? `${icon("video")}Online${a.location ? " \xB7 " + esc(a.location) : ""}` : `${icon("pin")}${esc(a.location || "In person")}`;
    const btns = [];
    if (actions && role !== "admin") {
      const upcoming = isActiveUpcoming(a);
      if (role === "faculty" && a.status === "pending" && upcoming) btns.push(`<button class="btn btn-primary btn-sm" data-act="confirm" data-id="${a.id}">${icon("check")}Confirm</button><button class="btn btn-ghost btn-sm" data-act="decline" data-id="${a.id}">Decline</button>`);
      if (a.status === "confirmed" && upcoming) {
        btns.push(`<button class="btn btn-ghost btn-sm" data-act="ics" data-id="${a.id}">${icon("download")}Add to calendar</button>`);
        btns.push(`<button class="btn btn-ghost btn-sm danger" data-act="cancel" data-id="${a.id}">Cancel</button>`);
      }
      if (role === "student" && a.status === "pending" && upcoming) btns.push(`<button class="btn btn-ghost btn-sm danger" data-act="cancel" data-id="${a.id}">Cancel request</button>`);
      if (role === "faculty" && a.status === "confirmed" && isPast(a)) btns.push(`<button class="btn btn-primary btn-sm" data-act="complete" data-id="${a.id}">${icon("check")}Mark completed</button>`);
    }
    const notes = [
      role !== "student" && a.notes ? `<p class="quote"><span>Student\u2019s note</span>${esc(a.notes)}</p>` : "",
      role === "student" && a.notes ? `<p class="quote"><span>Your note</span>${esc(a.notes)}</p>` : "",
      a.facultyNote ? `<p class="quote"><span>Faculty note</span>${esc(a.facultyNote)}</p>` : "",
      a.cancelNote ? `<p class="quote"><span>Cancellation note</span>${esc(a.cancelNote)}</p>` : ""
    ].join("");
    return `<li class="appt ${st}"><div class="datebox" aria-hidden="true"><span class="dd">${d.getDate()}</span><span class="mm">${d.toLocaleDateString("en-PH", { month: "short" })}</span></div>
    <div class="appt-main">
      <h3>${esc(who)} <span class="badge ${meta.cls}">${meta.label}</span></h3>
      <p class="meta"><span>${esc(fmtDay(a.date))} \xB7 ${esc(fmtRange(a.start, a.end))}</span><span class="where">${where}</span></p>
      <p class="topic">${esc(a.topic)}${role === "faculty" && a.yearSection ? ` \xB7 ${esc(a.yearSection)}` : ""}</p>${notes}
    </div>${btns.length ? `<div class="appt-actions">${btns.join("")}</div>` : ""}</li>`;
  }
  function bindApptActions(root, ctx) {
    root.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const { store, state } = ctx, p = state.profile;
      const a = state.appts.find((x) => x.id === b.dataset.id);
      if (!a) return;
      const actor = { role: p.role, uid: p.uid };
      const run = async (status, note, msg) => {
        b.disabled = true;
        try {
          await store.updateAppointment(a, status, { note, actor });
          toast(msg);
        } catch (err) {
          toast(friendlyError(err), "error");
          b.disabled = false;
        }
      };
      switch (b.dataset.act) {
        case "ics":
          return downloadICS(a);
        case "confirm":
          return run("confirmed", "", "Confirmed. The student has been notified.");
        case "complete":
          return run("completed", "", "Marked as completed.");
        case "decline": {
          const r = await confirmDialog({ title: "Decline this request?", message: `${a.studentName} will be notified and the slot opens again.`, confirmLabel: "Decline request", cancelLabel: "Go back", tone: "danger", noteLabel: "Reason (optional, the student will see it)" });
          return r && run("declined", r.note, "Request declined.");
        }
        case "cancel": {
          const mine = p.role === "student";
          const r = await confirmDialog({ title: "Cancel this consultation?", message: mine ? `${a.facultyName} will be notified and the slot opens for other students.` : `${a.studentName} will be notified. The slot will be closed so nobody else books it.`, confirmLabel: "Cancel consultation", cancelLabel: "Keep it", tone: "danger", noteLabel: "Reason (optional)" });
          return r && run("cancelled", r.note, "Consultation cancelled.");
        }
      }
    });
  }
  var empty = (title, text, cta = "") => `<div class="empty"><svg class="empty-art" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--mint)"/><path d="M18 40c0-12 8-20 24-20 0 15-9 22-21 22l-3 4z" fill="var(--fern)"/><path d="M23 38c3-5 7-8 12-10" stroke="var(--mint)" stroke-width="2.500" stroke-linecap="round" fill="none"/></svg><h3>${title}</h3><p>${text}</p>${cta}</div>`;
  var stat = (n, label) => `<div class="stat"><span class="stat-n">${n}</span><span class="stat-l">${label}</span></div>`;
  var greeting = () => {
    const h = (/* @__PURE__ */ new Date()).getHours();
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  };
  function dashboardView(ctx) {
    const { main: main2, state, store, subscribe } = ctx;
    const role = state.profile.role;
    main2.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>${greeting()}, ${esc(firstName(state.profile.name))}</h1><p class="muted">${esc(fmtFull(todayStr()))}</p></div><div id="head-cta"></div></div><div id="dash"></div></div>`;
    bindApptActions(main2, ctx);
    const dash = $("#dash", main2);
    let slots = [], users = [], roster = [];
    const unsubs = [subscribe(draw)];
    if (role === "student") unsubs.push(store.watchSlots((l) => {
      slots = l;
      draw();
    }));
    if (role === "faculty") unsubs.push(store.watchOwnSlots(state.profile.uid, (l) => {
      slots = l;
      draw();
    }));
    if (role === "admin") unsubs.push(store.watchAllUsers((l) => {
      users = l;
      draw();
    }), store.watchRoster((l) => {
      roster = l;
      draw();
    }));
    function draw() {
      const A = state.appts, now = /* @__PURE__ */ new Date();
      const upcoming = A.filter(isActiveUpcoming).sort((a, b) => apptStart(a) - apptStart(b));
      const pending = A.filter((a) => a.status === "pending" && !isPast(a));
      if (role === "student") {
        $("#head-cta", main2).innerHTML = `<a class="btn btn-primary" href="#/find">${icon("search")}Find a slot</a>`;
        const free = slots.filter((s) => s.date === todayStr() && s.status === "open" && toDate(s.date, s.start) > now).sort((a, b) => a.start.localeCompare(b.start));
        dash.innerHTML = `<div class="stats">${stat(upcoming.length, "Upcoming")}${stat(pending.length, "Waiting for approval")}${stat(A.filter((a) => a.status === "completed" || effectiveStatus(a) === "ended").length, "Consultations held")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Next consultation</h2><a href="#/appointments">All appointments</a></div>
          ${upcoming[0] ? `<ul class="appt-list">${apptCard(upcoming[0], role)}</ul>` : empty("Nothing booked yet", "Find a faculty member\u2019s open slot and request a time.", `<a class="btn btn-primary btn-sm" href="#/find">Find faculty</a>`)}</section>
        <section class="panel"><div class="panel-head"><h2>Free later today</h2><a href="#/find">See all slots</a></div>
          ${free.length ? `<ul class="mini-list">${free.slice(0, 6).map((s) => `<li>${avatar(s.facultyName, "sm")}<span><strong>${esc(s.facultyName)}</strong><span class="muted">${esc(fmtRange(s.start, s.end))}</span></span><a class="btn btn-ghost btn-sm" href="#/find">View</a></li>`).join("")}</ul>` : empty("No open slots left today", "Check tomorrow or later in the week.")}</section></div>`;
      } else if (role === "faculty") {
        $("#head-cta", main2).innerHTML = `<a class="btn btn-primary" href="#/availability">${icon("plus")}Add availability</a>`;
        const today = upcoming.filter((a) => a.status === "confirmed" && a.date === todayStr());
        const openAhead = slots.filter((s) => s.status === "open" && toDate(s.date, s.end) > now).length;
        dash.innerHTML = `<div class="stats">${stat(pending.length, "Requests to review")}${stat(today.length, "Confirmed today")}${stat(openAhead, "Open slots ahead")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Requests to review</h2></div>
          ${pending.length ? `<ul class="appt-list">${pending.sort((a, b) => apptStart(a) - apptStart(b)).map((a) => apptCard(a, role)).join("")}</ul>` : empty("You\u2019re all caught up", "New requests from students will show up here.")}</section>
        <section class="panel"><div class="panel-head"><h2>Today\u2019s schedule</h2><a href="#/appointments">All appointments</a></div>
          ${today.length ? `<ul class="appt-list">${today.map((a) => apptCard(a, role)).join("")}</ul>` : empty("No consultations today", openAhead ? "Your open slots are visible to students." : "Publish some consultation hours so students can book you.", openAhead ? "" : `<a class="btn btn-primary btn-sm" href="#/availability">Add availability</a>`)}</section></div>`;
      } else {
        $("#head-cta", main2).innerHTML = `<a class="btn btn-primary" href="#/admin">${icon("users")}Manage accounts</a>`;
        const students = users.filter((u) => u.role === "student").length;
        const facultyN = roster.filter((r) => r.role === "faculty").length;
        const counts = ["pending", "confirmed", "completed", "declined", "cancelled"].map((s) => [s, A.filter((a) => a.status === s).length]);
        const max = Math.max(1, ...counts.map((c) => c[1]));
        dash.innerHTML = `<div class="stats four">${stat(facultyN, "Faculty accounts")}${stat(students, "Students signed up")}${stat(A.length, "Appointments")}${stat(counts[0][1], "Waiting for approval")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Appointments by status</h2></div>
          <ul class="bars">${counts.map(([s, n]) => `<li><span>${STATUS[s].label}</span><span class="bar"><i class="${STATUS[s].cls}" style="width:${n / max * 100}%"></i></span><b>${n}</b></li>`).join("")}</ul></section>
        <section class="panel"><div class="panel-head"><h2>Latest requests</h2><a href="#/appointments">View all</a></div>
          ${A.length ? `<ul class="appt-list">${[...A].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 4).map((a) => apptCard(a, "admin", { actions: false })).join("")}</ul>` : empty("No appointments yet", "They\u2019ll appear here once students start booking.")}</section></div>`;
      }
    }
    draw();
    return () => unsubs.forEach((u) => u());
  }
  function appointmentsView(ctx) {
    const { main: main2, state, subscribe } = ctx;
    const role = state.profile.role;
    let tab = "upcoming", status = "all", q = "";
    main2.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Appointments</h1><p class="muted">${role === "admin" ? "Every consultation across the Institute." : "Your upcoming consultations and your history."}</p></div></div>
    <div class="tabs" role="tablist" aria-label="Appointments">
      <button role="tab" class="tab" id="t-up" aria-selected="true" aria-controls="list" data-tab="upcoming">Upcoming <span class="count-pill" id="c-up"></span></button>
      <button role="tab" class="tab" id="t-hi" aria-selected="false" aria-controls="list" data-tab="history" tabindex="-1">History <span class="count-pill" id="c-hi"></span></button></div>
    <div class="filters" id="filters" hidden>
      <div class="field inline"><label for="f-status">Status</label><select id="f-status"><option value="all">All</option><option value="completed">Completed</option><option value="ended">Ended (confirmed)</option><option value="declined">Declined</option><option value="cancelled">Cancelled</option><option value="expired">Expired</option></select></div>
      <div class="field inline grow"><label for="f-q">Search</label><input id="f-q" type="search" placeholder="${role === "student" ? "Faculty or topic" : "Student or topic"}"></div></div>
    <div id="list" role="tabpanel" aria-live="polite"></div></div>`;
    bindApptActions(main2, ctx);
    const tabs = $$("[role=tab]", main2);
    const setTab = (t) => {
      tab = t.dataset.tab;
      tabs.forEach((x) => {
        x.setAttribute("aria-selected", x === t);
        x.tabIndex = x === t ? 0 : -1;
      });
      $("#filters", main2).hidden = tab !== "history";
      draw();
    };
    tabs.forEach((t) => {
      t.onclick = () => setTab(t);
      t.onkeydown = (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const n = tabs[(tabs.indexOf(t) + 1) % 2];
          setTab(n);
          n.focus();
        }
      };
    });
    $("#f-status", main2).onchange = (e) => {
      status = e.target.value;
      draw();
    };
    $("#f-q", main2).oninput = (e) => {
      q = e.target.value.toLowerCase();
      draw();
    };
    function draw() {
      const A = state.appts;
      const up = A.filter(isActiveUpcoming).sort((a, b) => apptStart(a) - apptStart(b));
      const hi = A.filter((a) => !isActiveUpcoming(a)).sort((a, b) => apptStart(b) - apptStart(a));
      $("#c-up", main2).textContent = up.length;
      $("#c-hi", main2).textContent = hi.length;
      let list = tab === "upcoming" ? up : hi.filter((a) => (status === "all" || effectiveStatus(a) === status) && (!q || [a.facultyName, a.studentName, a.topic].join(" ").toLowerCase().includes(q)));
      $("#list", main2).setAttribute("aria-labelledby", tab === "upcoming" ? "t-up" : "t-hi");
      $("#list", main2).innerHTML = list.length ? `<ul class="appt-list panel flush">${list.map((a) => apptCard(a, role)).join("")}</ul>` : tab === "upcoming" ? empty("No upcoming consultations", role === "student" ? "Request a slot to get started." : "Requests and confirmed consultations will appear here.", role === "student" ? `<a class="btn btn-primary btn-sm" href="#/find">Find faculty</a>` : "") : empty("No history to show", hi.length ? "Try a different filter." : "Finished, declined and cancelled consultations are kept here.");
    }
    draw();
    return subscribe(draw);
  }
  function profileView({ main: main2, state, store, toast: toast2, setTextSize }) {
    const p = state.profile, isStu = p.role === "student", isFac = p.role === "faculty";
    const [yr, sec] = isStu && p.yearSection ? [p.yearSection.replace("BSIT-", "").slice(0, 1), p.yearSection.slice(-1)] : ["", ""];
    const notifSupported = "Notification" in window;
    main2.innerHTML = `<div class="wrap page narrow"><div class="page-head"><div><h1>Profile and settings</h1></div></div>
    <form class="panel form-grid" id="pf" novalidate>
      <div class="field full"><label for="p-name">Full name</label><input id="p-name" required value="${esc(p.name)}" autocomplete="name"></div>
      <div class="field full"><label for="p-email">DNSC email</label><input id="p-email" value="${esc(p.email)}" disabled aria-describedby="p-email-h"><p class="hint" id="p-email-h">Your email and role can\u2019t be changed here. Role: <strong>${esc(p.role)}</strong>.</p></div>
      ${isStu ? `<div class="field"><label for="p-yr">Year level</label><select id="p-yr" required>${[1, 2, 3, 4].map((y) => `<option ${String(y) === yr ? "selected" : ""}>${y}</option>`).join("")}</select></div>
      <div class="field"><label for="p-sec">Section</label><select id="p-sec" required>${"ABCDEFGH".split("").map((s) => `<option ${s === sec ? "selected" : ""}>${s}</option>`).join("")}</select></div>` : ""}
      ${isFac ? `<div class="field"><label for="p-dept">Department</label><input id="p-dept" value="${esc(p.department || "Institute of Computing")}"></div>
      <div class="field"><label for="p-office">Office or room</label><input id="p-office" value="${esc(p.office || "")}" placeholder="e.g. IC Faculty Room 2"></div>` : ""}
      <div class="full"><button class="btn btn-primary" type="submit">Save changes</button></div></form>
    <section class="panel"><h2>Alerts on this device</h2><p class="muted">In-app notifications are always on. You can also get a desktop or phone alert when ConsultEase is open in the background.</p>
      <button class="btn btn-ghost" id="alerts" ${notifSupported ? "" : "disabled"}>${!notifSupported ? "Not supported in this browser" : Notification.permission === "granted" ? "Browser alerts are on" : "Turn on browser alerts"}</button>
      <h2 class="mt">Display</h2><p class="muted">Make text bigger across the app.</p><button class="btn btn-ghost" id="size">${icon("text")}Change text size</button></section></div>`;
    $("#pf", main2).onsubmit = async (e) => {
      e.preventDefault();
      const name = $("#p-name", main2).value.trim();
      if (!name) {
        toast2("Enter your name.", "error");
        return;
      }
      const patch = { name };
      if (isStu) patch.yearSection = `BSIT-${$("#p-yr", main2).value}${$("#p-sec", main2).value}`;
      if (isFac) {
        patch.department = $("#p-dept", main2).value.trim();
        patch.office = $("#p-office", main2).value.trim();
      }
      try {
        await store.updateProfile(p.uid, patch);
        toast2("Profile saved.");
      } catch (err) {
        toast2(friendlyError(err), "error");
      }
    };
    $("#alerts", main2).onclick = async (e) => {
      if (!notifSupported) return;
      const r = await Notification.requestPermission();
      e.target.textContent = r === "granted" ? "Browser alerts are on" : "Alerts are blocked in your browser settings";
    };
    $("#size", main2).onclick = () => {
      setTextSize(true);
    };
  }

  // js/views-student.js
  init_util();
  init_config();
  function findView(ctx) {
    const { main: main2, store, state, toast: toast2, subscribe } = ctx;
    let faculty = [], slots = [];
    const f = { q: "", date: "any", mode: "any" };
    const expanded = /* @__PURE__ */ new Set();
    const days = Array.from({ length: 7 }, (_, i) => addDays(todayStr(), i));
    main2.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Find faculty</h1><p class="muted">Open consultation slots from Institute of Computing faculty. Times are shown in Philippine time.</p></div></div>
    <div class="filter-bar">
      <div class="field grow"><label for="q">Search faculty</label><input id="q" type="search" placeholder="Name or room" autocomplete="off"></div>
      <div class="field"><label for="mode">Meeting type</label><select id="mode"><option value="any">Online or in person</option><option value="in-person">In person</option><option value="online">Online</option></select></div></div>
    <fieldset class="day-chips"><legend>Day</legend><div class="chip-row" id="days"></div></fieldset>
    <div id="results" aria-live="polite"></div></div>`;
    $("#days", main2).innerHTML = [["any", "Any day"], ...days.map((d) => [d, fmtDay(d)])].map(([v, l]) => `<label class="chip-radio"><input type="radio" name="day" value="${v}" ${v === "any" ? "checked" : ""}><span>${esc(l)}</span></label>`).join("");
    $("#q", main2).oninput = (e) => {
      f.q = e.target.value.toLowerCase();
      draw();
    };
    $("#mode", main2).onchange = (e) => {
      f.mode = e.target.value;
      draw();
    };
    $("#days", main2).onchange = (e) => {
      f.date = e.target.value;
      draw();
    };
    const unsubs = [store.watchFaculty((l) => {
      faculty = l;
      draw();
    }), store.watchSlots((l) => {
      slots = l;
      draw();
    }), subscribe(() => {
    })];
    function bookable(s) {
      return s.status === "open" && toDate(s.date, s.start).getTime() - Date.now() > SETTINGS.minLeadMinutes * 6e4;
    }
    function draw() {
      const open = slots.filter((s) => bookable(s) && (f.date === "any" || s.date === f.date) && (f.mode === "any" || s.mode === f.mode));
      const now = /* @__PURE__ */ new Date();
      const list = faculty.filter((u) => !f.q || (u.name + " " + (u.office || "")).toLowerCase().includes(f.q)).sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) {
        $("#results", main2).innerHTML = empty(faculty.length ? "No faculty match your search" : "No faculty are listed yet", faculty.length ? "Try a different name." : "Faculty appear here once the admin has registered them and they\u2019ve signed in.");
        return;
      }
      const rows = list.map((u) => {
        const mine = open.filter((s) => s.facultyId === u.uid).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
        const nowOpen = slots.some((s) => s.facultyId === u.uid && s.status === "open" && s.date === todayStr() && toDate(s.date, s.start) <= now && toDate(s.date, s.end) > now);
        const byDay = {};
        mine.forEach((s) => {
          var _a;
          return (byDay[_a = s.date] || (byDay[_a] = [])).push(s);
        });
        return { u, mine, nowOpen, html: `<section class="faculty ${mine.length ? "" : "dim"}" aria-labelledby="fh-${u.uid}">
        <div class="faculty-head">${avatar(u.name, "lg")}<div><h2 id="fh-${u.uid}">${esc(u.name)} ${nowOpen ? `<span class="badge ok live"><i></i>Available now</span>` : ""}</h2>
          <p class="muted">${esc(u.department || "Institute of Computing")}${u.office ? " \xB7 " + esc(u.office) : ""}</p></div>
          <span class="count-note">${mine.length ? `${mine.length} open slot${mine.length === 1 ? "" : "s"}` : ""}</span></div>
        ${mine.length ? Object.entries(byDay).slice(0, expanded.has(u.uid) ? 99 : 4).map(([d, ss]) => `<div class="day-row"><span class="day-label">${esc(fmtDay(d))}</span><div class="slot-row">${ss.map((s) => `<button type="button" class="slot" data-slot="${esc(s.id)}" aria-label="${esc(fmtDay(d))}, ${esc(fmtRange(s.start, s.end))}, ${s.mode === "online" ? "online" : "in person"} with ${esc(u.name)}">${esc(fmtTime(s.start))}${s.mode === "online" ? icon("video") : ""}</button>`).join("")}</div></div>`).join("") + (!expanded.has(u.uid) && Object.keys(byDay).length > 4 ? `<button type="button" class="btn btn-ghost btn-sm more-days" data-more="${esc(u.uid)}">Show ${Object.keys(byDay).length - 4} more days</button>` : "") : `<p class="muted no-slots">No open slots${f.date !== "any" || f.mode !== "any" ? " for these filters" : " right now"}.</p>`}</section>` };
      }).sort((a, b) => (b.mine.length > 0) - (a.mine.length > 0) || b.nowOpen - a.nowOpen);
      $("#results", main2).innerHTML = `<div class="faculty-list">${rows.map((r) => r.html).join("")}</div>`;
    }
    main2.addEventListener("click", (e) => {
      const more = e.target.closest("[data-more]");
      if (more) {
        expanded.add(more.dataset.more);
        draw();
        return;
      }
      const b = e.target.closest("[data-slot]");
      if (!b) return;
      const slot = slots.find((s) => s.id === b.dataset.slot);
      if (slot) openBooking(slot, b);
    });
    function openBooking(slot, opener) {
      const p = state.profile;
      const mine = state.appts.filter(isActiveUpcoming);
      modal({
        title: "Request a consultation",
        body: `<div class="summary">${avatar(slot.facultyName, "lg")}<div><strong>${esc(slot.facultyName)}</strong><p>${esc(fmtDay(slot.date, true))} \xB7 ${esc(fmtRange(slot.start, slot.end))}</p>
        <p class="muted">${slot.mode === "online" ? icon("video") + "Online" : icon("pin") + "In person"}${slot.location ? " \xB7 " + esc(slot.location) : ""}</p></div></div>
        <div id="bk-error" class="alert error" role="alert" hidden></div>
        <form id="bk" novalidate>
          <fieldset class="field"><legend>What\u2019s it about?</legend><div class="chip-row">${SETTINGS.topics.map((t, i) => `<label class="chip-radio"><input type="radio" name="topic" value="${esc(t)}" ${i === 0 ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}</div></fieldset>
          <div class="field"><label for="bk-notes">Anything your instructor should know? <span class="muted">(optional)</span></label><textarea id="bk-notes" rows="3" maxlength="280" placeholder="e.g. I\u2019ll bring my Chapter 3 draft."></textarea></div>
          <p class="hint">Your request is held until ${esc(slot.facultyName)} confirms. You\u2019ll be notified here.</p>
          <div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Not now</button><button type="submit" class="btn btn-primary" id="bk-go">Request this slot</button></div></form>`,
        setup(el, close) {
          const err = (m) => {
            const a = $("#bk-error", el);
            a.textContent = m;
            a.hidden = false;
          };
          $("#bk", el).addEventListener("submit", async (e) => {
            e.preventDefault();
            if (mine.length >= SETTINGS.maxActiveBookings) return err(`You already have ${SETTINGS.maxActiveBookings} active requests. Cancel one or wait for a consultation to finish first.`);
            if (mine.some((a) => overlaps(a, slot))) return err("You already have a consultation at that time.");
            const btn = $("#bk-go", el);
            btn.disabled = true;
            btn.textContent = "Sending\u2026";
            try {
              await store.bookSlot(slot, p, { topic: new FormData(e.target).get("topic"), notes: $("#bk-notes", el).value.trim() });
              close();
              toast2("Request sent. You\u2019ll be notified when it\u2019s confirmed.");
              ctx.navigate("appointments");
            } catch (ex) {
              btn.disabled = false;
              btn.textContent = "Request this slot";
              if (ex.code === "slot-taken") {
                close();
                toast2(friendlyError(ex), "error");
              } else err(friendlyError(ex));
            }
          });
        }
      });
    }
    return () => unsubs.forEach((u) => u());
  }

  // js/views-faculty.js
  init_util();
  init_config();
  var DOW = [["1", "Mon"], ["2", "Tue"], ["3", "Wed"], ["4", "Thu"], ["5", "Fri"], ["6", "Sat"]];
  function availabilityView(ctx) {
    const { main: main2, store, state, toast: toast2, subscribe } = ctx;
    const me = state.profile;
    let mine = [], repeat = false;
    main2.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>My availability</h1><p class="muted">Publish the times students can book. They\u2019ll see open slots right away.</p></div></div>
    <div class="avail-grid">
      <form class="panel form-grid" id="af" novalidate aria-labelledby="af-title">
        <h2 id="af-title" class="full">Add consultation hours</h2>
        <div class="seg full" role="group" aria-label="How often"><button type="button" class="seg-btn on" data-r="0" aria-pressed="true">One day</button><button type="button" class="seg-btn" data-r="1" aria-pressed="false">${icon("repeat")}Repeat weekly</button></div>
        <div class="field full" id="one"><label for="a-date">Date</label><input id="a-date" type="date" min="${todayStr()}" value="${addDays(todayStr(), 1)}"></div>
        <div id="rep" class="full form-grid" hidden>
          <fieldset class="field full"><legend>Days of the week</legend><div class="chip-row">${DOW.map(([v, l]) => `<label class="chip-radio"><input type="checkbox" name="dow" value="${v}" ${["1", "3"].includes(v) ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></fieldset>
          <div class="field"><label for="a-from">Starting</label><input id="a-from" type="date" min="${todayStr()}" value="${todayStr()}"></div>
          <div class="field"><label for="a-weeks">For how many weeks</label><select id="a-weeks">${[1, 2, 3, 4, 6, 8, 12, 16].map((w) => `<option ${w === 4 ? "selected" : ""} value="${w}">${w} week${w > 1 ? "s" : ""}</option>`).join("")}</select></div></div>
        <div class="field"><label for="a-start">From</label><input id="a-start" type="time" value="09:00" required></div>
        <div class="field"><label for="a-end">Until</label><input id="a-end" type="time" value="11:00" required></div>
        <div class="field"><label for="a-len">Slot length</label><select id="a-len">${SETTINGS.slotLengths.map((l) => `<option value="${l}" ${l === 30 ? "selected" : ""}>${l} minutes</option>`).join("")}</select></div>
        <div class="field"><label for="a-mode">Meeting type</label><select id="a-mode"><option value="in-person">In person</option><option value="online">Online</option></select></div>
        <div class="field full"><label for="a-loc" id="a-loc-l">Room</label><input id="a-loc" value="${esc(me.office || "")}" placeholder="e.g. IC Faculty Room 2" maxlength="120"></div>
        <div class="preview full" id="preview" aria-live="polite"></div>
        <div class="full"><button class="btn btn-primary btn-lg" type="submit" id="a-go">${icon("plus")}Publish slots</button></div></form>
      <section aria-labelledby="up-title"><div class="panel-head plain"><h2 id="up-title">Your upcoming slots</h2></div><div id="slots"></div></section></div></div>`;
    const val = (id) => $("#" + id, main2).value;
    function build() {
      const start = val("a-start"), end = val("a-end"), len = Number(val("a-len"));
      const times = [];
      if (start && end && minutesOf(end) > minutesOf(start)) for (let t = start; minutesOf(t) + len <= minutesOf(end); t = addMinutes(t, len)) times.push(t);
      let dates = [];
      if (!repeat) {
        if (val("a-date")) dates = [val("a-date")];
      } else {
        const dows = $$("[name=dow]:checked", main2).map((c) => Number(c.value)), from = val("a-from") || todayStr(), weeks = Number(val("a-weeks"));
        for (let i = 0; i < weeks * 7; i++) {
          const d = addDays(from, i);
          if (dows.includes(toDate(d).getDay())) dates.push(d);
        }
      }
      const now = Date.now();
      const slots = [];
      for (const date of dates) for (const t of times) {
        if (toDate(date, t).getTime() <= now) continue;
        slots.push({ id: slotId(me.uid, date, t), facultyId: me.uid, facultyName: me.name, date, start: t, end: addMinutes(t, len), mode: val("a-mode"), location: val("a-loc").trim(), status: "open", bookedBy: null, appointmentId: null });
      }
      return { slots, times, dates };
    }
    function preview() {
      $("#a-loc-l", main2).textContent = val("a-mode") === "online" ? "Meeting link or instructions" : "Room";
      $("#a-loc", main2).placeholder = val("a-mode") === "online" ? "e.g. Google Meet link (shared after you confirm)" : "e.g. IC Faculty Room 2";
      const { slots, times, dates } = build(), el = $("#preview", main2);
      if (minutesOf(val("a-end") || "00:00") <= minutesOf(val("a-start") || "00:00")) el.innerHTML = `<span class="bad">The end time must be after the start time.</span>`;
      else if (!times.length) el.innerHTML = `<span class="bad">That window is shorter than one slot.</span>`;
      else if (!dates.length || !slots.length) el.innerHTML = `<span class="bad">No future dates selected.</span>`;
      else el.innerHTML = `${icon("spark")}<span>This adds <strong>${slots.length} slot${slots.length > 1 ? "s" : ""}</strong> across ${dates.length} day${dates.length > 1 ? "s" : ""}: ${esc(times.slice(0, 4).map(fmtTime).join(", "))}${times.length > 4 ? ", \u2026" : ""}</span>`;
    }
    $("#af", main2).addEventListener("input", preview);
    $("#af", main2).addEventListener("change", preview);
    $$(".seg-btn", main2).forEach((b) => b.addEventListener("click", () => {
      repeat = b.dataset.r === "1";
      $$(".seg-btn", main2).forEach((x) => {
        x.classList.toggle("on", x === b);
        x.setAttribute("aria-pressed", x === b);
      });
      $("#one", main2).hidden = repeat;
      $("#rep", main2).hidden = !repeat;
      preview();
    }));
    $("#af", main2).addEventListener("submit", async (e) => {
      e.preventDefault();
      const { slots } = build();
      if (!slots.length) {
        preview();
        toast2("Check the times and dates, then try again.", "error");
        return;
      }
      const fresh = slots.filter((s) => !mine.some((m) => overlaps(m, s)));
      const skipped = slots.length - fresh.length;
      if (!fresh.length) {
        toast2("Those times overlap slots you already published.", "error");
        return;
      }
      const btn = $("#a-go", main2);
      btn.disabled = true;
      try {
        await store.createSlots(fresh);
        toast2(`Published ${fresh.length} slot${fresh.length > 1 ? "s" : ""}${skipped ? `. Skipped ${skipped} that overlap existing ones` : ""}.`);
      } catch (err) {
        toast2(friendlyError(err), "error");
      }
      btn.disabled = false;
    });
    function drawSlots() {
      const now = /* @__PURE__ */ new Date();
      const up = mine.filter((s) => toDate(s.date, s.end) > now).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
      if (!up.length) {
        $("#slots", main2).innerHTML = `<div class="panel">${empty("No slots published", "Add your consultation hours and students can start booking.")}</div>`;
        return;
      }
      const byDay = {};
      up.forEach((s) => {
        var _a;
        return (byDay[_a = s.date] || (byDay[_a] = [])).push(s);
      });
      $("#slots", main2).innerHTML = Object.entries(byDay).map(([d, ss]) => `<div class="panel day-block"><h3>${esc(fmtDay(d, true))}</h3><ul class="slot-list">${ss.map((s) => {
        const a = s.appointmentId && state.appts.find((x) => x.id === s.appointmentId);
        const badge = s.status === "booked" ? a?.status === "confirmed" ? `<span class="badge ok">Confirmed</span>` : `<span class="badge warn">Request pending</span>` : s.status === "closed" ? `<span class="badge muted">Closed</span>` : `<span class="badge ok-soft">Open</span>`;
        return `<li><span class="slot-time">${esc(fmtRange(s.start, s.end))}</span><span class="slot-info">${s.mode === "online" ? icon("video") + "Online" : icon("pin") + esc(s.location || "In person")}${a ? ` \xB7 ${esc(a.studentName)}` : ""}</span>${badge}
        <span class="slot-actions">${s.status === "open" ? `<button class="btn btn-ghost btn-sm" data-close-slot="${esc(s.id)}">Close</button>` : s.status === "closed" ? `<button class="btn btn-ghost btn-sm" data-open-slot="${esc(s.id)}">Reopen</button>` : `<a class="btn btn-ghost btn-sm" href="#/appointments">View</a>`}
        ${s.status !== "booked" ? `<button class="btn btn-ghost btn-sm danger" data-del="${esc(s.id)}" aria-label="Delete slot ${esc(fmtTime(s.start))} on ${esc(fmtDay(s.date))}">${icon("trash")}</button>` : ""}</span></li>`;
      }).join("")}</ul></div>`).join("");
    }
    $("#slots", main2).addEventListener("click", async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      try {
        if (b.dataset.closeSlot) {
          await store.setSlotStatus(b.dataset.closeSlot, "closed");
          toast2("Slot closed. Students can\u2019t book it.");
        } else if (b.dataset.openSlot) {
          await store.setSlotStatus(b.dataset.openSlot, "open");
          toast2("Slot reopened.");
        } else if (b.dataset.del) {
          const ok = await confirmDialog({ title: "Delete this slot?", message: "Students will no longer see it.", confirmLabel: "Delete slot", cancelLabel: "Keep", tone: "danger" });
          if (ok) {
            await store.deleteSlot(b.dataset.del);
            toast2("Slot deleted.");
          }
        }
      } catch (err) {
        toast2(friendlyError(err), "error");
      }
    });
    preview();
    const unsubs = [store.watchOwnSlots(me.uid, (l) => {
      mine = l;
      drawSlots();
    }), subscribe(drawSlots)];
    return () => unsubs.forEach((u) => u());
  }

  // js/views-admin.js
  init_util();
  init_config();
  function adminView(ctx) {
    const { main: main2, store, state, toast: toast2 } = ctx;
    let roster = [], users = [], tab = "staff", q = "";
    main2.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Accounts</h1><p class="muted">Faculty and admin access is granted here, by email. Students sign up on their own.</p></div></div>
    <div class="tabs" role="tablist" aria-label="Account types">
      <button role="tab" class="tab" id="t-staff" aria-selected="true" aria-controls="panel" data-tab="staff">Faculty and admins</button>
      <button role="tab" class="tab" id="t-stu" aria-selected="false" aria-controls="panel" data-tab="students" tabindex="-1">Students</button></div>
    <div id="panel" role="tabpanel" aria-labelledby="t-staff"></div></div>`;
    const tabs = $$("[role=tab]", main2);
    const setTab = (t) => {
      tab = t.dataset.tab;
      q = "";
      tabs.forEach((x) => {
        x.setAttribute("aria-selected", x === t);
        x.tabIndex = x === t ? 0 : -1;
      });
      $("#panel", main2).setAttribute("aria-labelledby", t.id);
      buildPanel();
    };
    tabs.forEach((t) => {
      t.onclick = () => setTab(t);
      t.onkeydown = (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const n = tabs[(tabs.indexOf(t) + 1) % 2];
          setTab(n);
          n.focus();
        }
      };
    });
    function buildPanel() {
      const panel = $("#panel", main2);
      if (tab === "staff") {
        panel.innerHTML = `<div class="avail-grid"><form class="panel form-grid" id="rf" novalidate>
        <h2 class="full">Register a faculty member</h2>
        <div class="field full"><label for="r-name">Full name</label><input id="r-name" required placeholder="e.g. Prof. Juan Dela Cruz" autocomplete="off"></div>
        <div class="field full"><label for="r-email">DNSC email</label><input id="r-email" type="email" required placeholder="name@${esc(SETTINGS.allowedDomain)}" autocomplete="off" aria-describedby="r-email-h"><p class="hint" id="r-email-h">They get faculty access the first time they sign in with this email.</p></div>
        <div class="field"><label for="r-dept">Department</label><input id="r-dept" value="Institute of Computing"></div>
        <div class="field"><label for="r-role">Access</label><select id="r-role"><option value="faculty">Faculty</option><option value="admin">Admin</option></select></div>
        <div class="full"><button class="btn btn-primary" type="submit">${icon("plus")}Register account</button></div></form>
        <section aria-labelledby="rl-t"><div class="panel-head plain"><h2 id="rl-t">Registered accounts</h2></div><div id="list"></div></section></div>`;
        $("#rf", main2).onsubmit = async (e) => {
          e.preventDefault();
          const name = $("#r-name", main2).value.trim(), email = $("#r-email", main2).value.trim().toLowerCase();
          if (!name) return toast2("Enter the person\u2019s name.", "error");
          if (!isDnscEmail(email)) return toast2(`Use an email ending in @${SETTINGS.allowedDomain}.`, "error");
          if (roster.some((r) => r.email === email)) return toast2("That email is already registered.", "error");
          try {
            await store.addRoster({ name, email, department: $("#r-dept", main2).value.trim(), role: $("#r-role", main2).value }, { uid: state.profile.uid });
            toast2(`${name} registered. They can sign in now.`);
            e.target.reset();
            $("#r-dept", main2).value = "Institute of Computing";
          } catch (err) {
            toast2(friendlyError(err), "error");
          }
        };
      } else {
        panel.innerHTML = `<div class="panel flush-top"><div class="field"><label for="s-q">Search students</label><input id="s-q" type="search" placeholder="Name, email or section"></div></div><div id="list"></div>`;
        $("#s-q", main2).oninput = (e) => {
          q = e.target.value.toLowerCase();
          drawList();
        };
      }
      drawList();
    }
    function drawList() {
      const el = $("#list", main2);
      if (!el) return;
      if (tab === "staff") {
        el.innerHTML = roster.length ? `<ul class="people panel flush">${[...roster].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
          const u = users.find((x) => x.email === r.email);
          const self = r.email === state.profile.email;
          return `<li>${avatar(r.name)}<div class="who"><strong>${esc(r.name)}</strong><span class="muted">${esc(r.email)} \xB7 ${esc(r.department || "")}</span></div>
          <span class="badge ${r.role === "admin" ? "done" : "ok-soft"}">${r.role === "admin" ? "Admin" : "Faculty"}</span><span class="badge ${u ? "ok" : "warn"}">${u ? "Signed in" : "Waiting for first sign-in"}</span>
          ${self ? `<span class="muted small">You</span>` : `<button class="btn btn-ghost btn-sm danger" data-rm="${esc(r.email)}" data-name="${esc(r.name)}">Remove</button>`}</li>`;
        }).join("")}</ul>` : `<div class="panel">${empty("No faculty registered", "Add a faculty member\u2019s DNSC email so they can sign in as faculty.")}</div>`;
      } else {
        const list = users.filter((u) => u.role === "student" && (!q || (u.name + u.email + (u.yearSection || "")).toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
        el.innerHTML = list.length ? `<ul class="people panel flush">${list.map((u) => `<li>${avatar(u.name)}<div class="who"><strong>${esc(u.name)}</strong><span class="muted">${esc(u.email)}${u.yearSection ? " \xB7 " + esc(u.yearSection) : ""}</span></div>
          <span class="badge ${u.active === false ? "bad" : "ok"}">${u.active === false ? "Disabled" : "Active"}</span>
          <button class="btn btn-ghost btn-sm ${u.active === false ? "" : "danger"}" data-toggle="${esc(u.uid)}" data-active="${u.active === false ? "1" : "0"}">${u.active === false ? "Enable" : "Disable"}</button></li>`).join("")}</ul>` : `<div class="panel">${empty("No students found", users.some((u) => u.role === "student") ? "Try a different search." : "Students appear here after they create an account.")}</div>`;
      }
    }
    main2.addEventListener("click", async (e) => {
      const rm = e.target.closest("[data-rm]"), tg = e.target.closest("[data-toggle]");
      try {
        if (rm) {
          const r = await confirmDialog({ title: `Remove ${rm.dataset.name}?`, message: "They keep a student-level account but lose faculty access. Their published slots stay until they\u2019re deleted.", confirmLabel: "Remove access", cancelLabel: "Keep", tone: "danger" });
          if (r) {
            await store.removeRoster(rm.dataset.rm);
            toast2("Access removed.");
          }
        } else if (tg) {
          const enable = tg.dataset.active === "1";
          const r = enable || await confirmDialog({ title: "Disable this student?", message: "They won\u2019t be able to use ConsultEase until you enable the account again.", confirmLabel: "Disable account", cancelLabel: "Cancel", tone: "danger" });
          if (r) {
            await store.setUserActive(tg.dataset.toggle, enable);
            toast2(enable ? "Account enabled." : "Account disabled.");
          }
        }
      } catch (err) {
        toast2(friendlyError(err), "error");
      }
    });
    buildPanel();
    const unsubs = [store.watchRoster((l) => {
      roster = l;
      drawList();
    }), store.watchAllUsers((l) => {
      users = l;
      drawList();
    })];
    return () => unsubs.forEach((u) => u());
  }

  // js/app.js
  var main = $("#main");
  var header = $("#site-header");
  var footer = $("#site-footer");
  var LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#1F7A4D"/><path d="M9 21c0-7 4.500-11 14-11 0 9-5 13-12 13l-2 3z" fill="#F5F8F2"/><path d="M12 20c2-3 4-5 7-6" stroke="#1F7A4D" stroke-width="1.800" stroke-linecap="round" fill="none"/></svg>`;
  (async () => {
    let store;
    try {
      store = isFirebaseConfigured ? await (await Promise.resolve().then(() => (init_store_firebase(), store_firebase_exports))).createStore(firebaseConfig) : (await Promise.resolve().then(() => (init_store_demo(), store_demo_exports))).createStore();
    } catch (e) {
      console.error(e);
      main.innerHTML = `<div class="boot"><h1>Can\u2019t start ConsultEase</h1><p>The Firebase libraries couldn\u2019t load. Check your internet connection and refresh the page.</p></div>`;
      throw e;
    }
    const state = { phase: "loading", authUser: null, profile: null, appts: [], notifs: [], listeners: /* @__PURE__ */ new Set() };
    const emitState = () => state.listeners.forEach((f) => f());
    const subscribe = (fn) => {
      state.listeners.add(fn);
      return () => state.listeners.delete(fn);
    };
    const navigate = (path) => {
      if (location.hash === "#/" + path) route();
      else location.hash = "#/" + path;
    };
    const ctx = { store, state, get main() {
      return main;
    }, navigate, toast, modal, subscribe, setTextSize };
    let sessionUnsubs = [];
    let cleanupView = null;
    let authNotice = "";
    store.onAuthChanged(async (au) => {
      sessionUnsubs.forEach((u) => u());
      sessionUnsubs = [];
      state.profile = null;
      state.appts = [];
      state.notifs = [];
      if (!au) {
        state.authUser = null;
        state.phase = "out";
        return refresh();
      }
      if (!isDnscEmail(au.email)) {
        authNotice = friendlyError({ code: "domain" });
        await store.signOut();
        return;
      }
      state.authUser = au;
      if (!au.emailVerified) {
        state.phase = "verify";
        return refresh();
      }
      try {
        const profile = await store.ensureProfile(au);
        if (profile.active === false) {
          state.profile = profile;
          state.phase = "disabled";
          return refresh();
        }
        state.profile = profile;
        state.phase = "ready";
        sessionUnsubs.push(
          store.watchProfile(au.uid, (p) => {
            if (!p) return;
            const roleChanged = state.profile && p.role !== state.profile.role;
            state.profile = p;
            if (p.active === false) {
              state.phase = "disabled";
              refresh();
            } else if (roleChanged) {
              refresh();
              toast(`Your account is now ${p.role}.`);
            } else emitState();
          }),
          store.watchAppointments(profile, (l) => {
            state.appts = l;
            emitState();
            checkReminders();
          }),
          store.watchNotifications(au.uid, onNotifs)
        );
        refresh();
        if (profile.role === "student" && !profile.yearSection) askYearSection();
      } catch (e) {
        console.error(e);
        state.phase = "error";
        state.error = friendlyError(e);
        refresh();
      }
    });
    function refresh() {
      renderChrome();
      route();
    }
    function renderChrome() {
      const banner = $("#demo-banner");
      if (store.mode === "demo") {
        banner.hidden = false;
        banner.innerHTML = `<div class="wrap"><span><strong>Demo mode.</strong> Data is saved only in this browser. Add your Firebase keys in <code>js/firebase-config.js</code> to go live.</span><button class="link-btn" id="reset-demo">Reset demo data</button></div>`;
        $("#reset-demo").onclick = () => {
          store.reset();
          toast("Demo data reset.");
        };
      }
      if (state.phase === "ready") renderAppHeader();
      else renderPublicHeader();
      footer.innerHTML = state.phase === "ready" ? `<div class="wrap foot-min"><span>ConsultEase \xB7 Davao del Norte State College \xB7 Institute of Computing</span></div>` : `<div class="foot-public">
        <div class="wrap foot-grid">
          <div><a class="brand" href="#/">${LOGO}<span>ConsultEase</span></a>
            <p class="foot-note">Consultation scheduling for BSIT students and Institute of Computing faculty of Davao del Norte State College.</p></div>
          <div><h2 class="foot-h">Project team</h2><p class="foot-note">IT 415 \xB7 BSIT-3F<br>Boleche, Cuerpo, Derla, Maquiso, Quiber</p></div>
          <div><h2 class="foot-h">Access</h2><p class="foot-note">DNSC accounts only (@${esc(SETTINGS.allowedDomain)}).<br>Faculty accounts are assigned by the admin.</p></div>
        </div></div>`;
    }
    function renderPublicHeader() {
      header.className = "site-header public";
      header.innerHTML = `<div class="wrap bar">
    <a class="brand" href="#/">${LOGO}<span>ConsultEase</span></a>
    <nav aria-label="Main" class="pub-nav"><a href="#/" data-jump="how">How it works</a><a href="#/" data-jump="rules">Who can join</a><a href="#/" data-jump="faq">FAQ</a></nav>
    <div class="bar-actions"><a class="btn btn-ghost btn-sm" href="#/auth">Sign in</a><a class="btn btn-primary btn-sm" href="#/auth?mode=signup">Create account</a></div></div>`;
      $$("[data-jump]", header).forEach((a) => a.addEventListener("click", (e) => {
        e.preventDefault();
        const go = () => document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        if (location.hash !== "#/" && location.hash !== "") {
          location.hash = "#/";
          setTimeout(go, 60);
        } else go();
      }));
    }
    const NAV = {
      student: [["dashboard", "home", "Home"], ["find", "search", "Find faculty"], ["appointments", "calendar", "Appointments"]],
      faculty: [["dashboard", "home", "Home"], ["availability", "clock", "My availability"], ["appointments", "calendar", "Appointments"]],
      admin: [["dashboard", "home", "Overview"], ["admin", "users", "Accounts"], ["appointments", "calendar", "Appointments"]]
    };
    function renderAppHeader() {
      const p = state.profile;
      header.className = "site-header app";
      header.innerHTML = `<div class="wrap bar">
    <a class="brand" href="#/dashboard">${LOGO}<span>ConsultEase</span></a>
    <nav id="nav" aria-label="Main">${NAV[p.role].map(([path, ic, label]) => `<a href="#/${path}" data-nav="${path}">${icon(ic)}<span>${label}</span></a>`).join("")}</nav>
    <div class="bar-actions">
      <button id="bell" class="icon-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="notif-panel" aria-label="Notifications">${icon("bell")}<span id="bell-count" class="count" hidden></span></button>
      <div class="menu-wrap">
        <button id="userbtn" class="user-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="usermenu">${avatar(p.name)}<span class="user-name">${esc(firstName(p.name))}</span></button>
        <div id="usermenu" class="popover menu" role="menu" hidden>
          <div class="menu-who"><strong>${esc(p.name)}</strong><span>${esc(p.email)}</span><span class="badge muted">${esc(p.role)}</span></div>
          <a role="menuitem" href="#/profile">${icon("user")}Profile and settings</a>
          <button role="menuitem" id="textsize">${icon("text")}Text size: <span id="textsize-val"></span></button>
          <button role="menuitem" id="signout">${icon("logout")}Sign out</button>
        </div>
      </div>
    </div>
    <div id="notif-panel" class="popover notif" role="dialog" aria-label="Notifications" hidden></div></div>`;
      const bell = $("#bell"), panel = $("#notif-panel"), ub = $("#userbtn"), um = $("#usermenu");
      const toggle = (btn, pop, other) => {
        const open = pop.hidden;
        other.hidden = true;
        $(`[aria-expanded]`, other.parentElement)?.setAttribute("aria-expanded", "false");
        pop.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
        if (open) {
          (pop.querySelector("a,button") || pop).focus?.();
        }
      };
      bell.onclick = (e) => {
        e.stopPropagation();
        ub.setAttribute("aria-expanded", "false");
        um.hidden = true;
        toggle(bell, panel, um);
        drawNotifs();
      };
      ub.onclick = (e) => {
        e.stopPropagation();
        bell.setAttribute("aria-expanded", "false");
        panel.hidden = true;
        toggle(ub, um, panel);
      };
      document.onclick = (e) => {
        if (!e.target.closest("#notif-panel,#usermenu")) {
          panel.hidden = true;
          um.hidden = true;
          bell.setAttribute("aria-expanded", "false");
          ub.setAttribute("aria-expanded", "false");
        }
      };
      document.onkeydown = (e) => {
        if (e.key === "Escape" && (!panel.hidden || !um.hidden)) {
          const was = !panel.hidden ? bell : ub;
          panel.hidden = true;
          um.hidden = true;
          bell.setAttribute("aria-expanded", "false");
          ub.setAttribute("aria-expanded", "false");
          was.focus();
        }
      };
      $("#signout").onclick = () => store.signOut();
      $("#textsize").onclick = (e) => {
        e.stopPropagation();
        setTextSize(true);
      };
      setTextSize(false);
      drawNotifs();
    }
    const SIZES = [["Normal", 100], ["Large", 115], ["Largest", 130]];
    function setTextSize(advance) {
      let i = 0;
      try {
        i = Number(localStorage.getItem("ce-size") || 0);
      } catch {
      }
      if (advance) {
        i = (i + 1) % SIZES.length;
        try {
          localStorage.setItem("ce-size", i);
        } catch {
        }
      }
      document.documentElement.style.fontSize = SIZES[i][1] + "%";
      const v = $("#textsize-val");
      if (v) v.textContent = SIZES[i][0];
    }
    setTextSize(false);
    let seenNotif = null;
    function onNotifs(list) {
      state.notifs = list;
      const fresh = seenNotif ? list.filter((n) => !seenNotif.has(n.id) && !n.read) : [];
      seenNotif = new Set(list.map((n) => n.id));
      for (const n of fresh) {
        toast(n.title + " \u2013 " + n.message.slice(0, 80));
        if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(n.title, { body: n.message });
      }
      drawNotifs();
      emitState();
    }
    function drawNotifs() {
      const count = $("#bell-count");
      if (!count) return;
      const unread = state.notifs.filter((n) => !n.read).length;
      count.hidden = !unread;
      count.textContent = unread > 9 ? "9+" : unread;
      $("#bell").setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
      const panel = $("#notif-panel");
      panel.innerHTML = `<div class="pop-head"><h2>Notifications</h2>${unread ? `<button class="link-btn" id="read-all">Mark all as read</button>` : ""}</div>
    <ul class="notif-list">${state.notifs.length ? state.notifs.map((n) => `
      <li><button class="notif-item ${n.read ? "" : "unread"}" data-id="${esc(n.id)}"><span class="dot" aria-hidden="true"></span>
        <span><strong>${esc(n.title)}</strong><span class="n-msg">${esc(n.message)}</span><span class="n-time">${esc(relTime(n.createdAt))}${n.read ? "" : " \xB7 unread"}</span></span></button></li>`).join("") : `<li class="empty-sm">Nothing yet. Booking requests and updates will show up here.</li>`}</ul>`;
      $("#read-all")?.addEventListener("click", () => store.markAllRead(state.profile.uid));
      $$(".notif-item", panel).forEach((b) => b.addEventListener("click", () => {
        store.markRead(b.dataset.id);
        panel.hidden = true;
        $("#bell").setAttribute("aria-expanded", "false");
        navigate("appointments");
      }));
    }
    const sent = /* @__PURE__ */ new Set();
    function checkReminders() {
      if (state.phase !== "ready") return;
      const now = Date.now(), p = state.profile;
      for (const a of state.appts) {
        if (a.status !== "confirmed") continue;
        const diff = apptStart(a).getTime() - now;
        if (diff <= 0 || diff > 864e5) continue;
        const kind = diff <= 36e5 ? "r1" : "r24";
        const key = `rem_${a.id}_${kind}_${p.uid}`;
        if (sent.has(key)) continue;
        sent.add(key);
        const other = p.role === "student" ? a.facultyName : `${a.studentName} (${a.yearSection || "BSIT"})`;
        store.notifySelf(p.uid, key, {
          type: "reminder",
          apptId: a.id,
          title: kind === "r1" ? "Consultation starts within the hour" : "Consultation coming up",
          message: `${other} \xB7 ${fmtDay(a.date)} at ${fmtTime(a.start)}${a.location ? " \xB7 " + a.location : ""}.`
        }).catch(() => {
        });
      }
    }
    setInterval(checkReminders, 6e4);
    function askYearSection() {
      modal({
        title: "Which class are you in?",
        body: `<p>Faculty see this when you request a consultation.</p>
      <form id="ys-form" class="form-grid">
        <div class="field"><label for="ys-year">Year level</label><select id="ys-year" required><option value="">Choose\u2026</option>${[1, 2, 3, 4].map((y) => `<option>${y}</option>`).join("")}</select></div>
        <div class="field"><label for="ys-sec">Section</label><select id="ys-sec" required><option value="">Choose\u2026</option>${"ABCDEFGH".split("").map((s) => `<option>${s}</option>`).join("")}</select></div>
        <button class="btn btn-primary full" type="submit">Save</button></form>`,
        setup(el, close) {
          el.addEventListener("cancel", (e) => e.preventDefault());
          el.querySelector("[data-close]").hidden = true;
          el.querySelector("#ys-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const ys = `BSIT-${el.querySelector("#ys-year").value}${el.querySelector("#ys-sec").value}`;
            try {
              await store.updateProfile(state.profile.uid, { yearSection: ys });
              state.profile = { ...state.profile, yearSection: ys };
              close();
              toast("Saved.");
            } catch (err) {
              toast(friendlyError(err), "error");
            }
          });
        }
      });
    }
    const VIEWS = {
      dashboard: dashboardView,
      appointments: appointmentsView,
      profile: profileView,
      find: findView,
      availability: availabilityView,
      admin: adminView
    };
    const ROLE_ROUTES = { student: ["dashboard", "find", "appointments", "profile"], faculty: ["dashboard", "availability", "appointments", "profile"], admin: ["dashboard", "admin", "appointments", "profile"] };
    function route() {
      cleanupView?.();
      cleanupView = null;
      const [path, qs] = location.hash.replace(/^#\/?/, "").split("?");
      const params = new URLSearchParams(qs || "");
      let view, name = path;
      switch (state.phase) {
        case "loading":
          return;
        case "verify":
          view = verifyView;
          name = "verify";
          break;
        case "disabled":
          view = disabledView;
          name = "disabled";
          break;
        case "error":
          main.innerHTML = `<div class="boot"><h1>We couldn\u2019t load your account</h1><p>${esc(state.error)}</p><button class="btn btn-primary" id="retry">Try again</button> <button class="btn btn-ghost" id="out">Sign out</button></div>`;
          $("#retry").onclick = () => location.reload();
          $("#out").onclick = () => store.signOut();
          return;
        case "out":
          if (path === "auth") {
            view = authView;
          } else {
            view = landingView;
            name = "";
            if (path) {
              location.replace("#/");
              return;
            }
          }
          break;
        default: {
          const allowed = ROLE_ROUTES[state.profile.role];
          if (!allowed.includes(path)) {
            location.replace("#/dashboard");
            return;
          }
          view = VIEWS[path];
        }
      }
      main.innerHTML = "";
      document.title = `${{ "": "Book faculty consultations", auth: "Sign in", verify: "Verify your email", disabled: "Account disabled", dashboard: "Home", find: "Find faculty", availability: "My availability", appointments: "Appointments", profile: "Profile", admin: "Accounts" }[name] || "ConsultEase"} \u2013 ConsultEase`;
      $$("#nav a").forEach((a) => {
        if (a.dataset.nav === path) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      const viewEl = document.createElement("div");
      main.append(viewEl);
      cleanupView = view({ ...ctx, main: viewEl, params, notice: authNotice }) || null;
      authNotice = "";
      if (state.phase === "ready" || path === "auth") {
        const h = main.querySelector("h1");
        if (h) {
          h.tabIndex = -1;
          h.focus({ preventScroll: true });
        }
      }
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", route);
  })();
})();
