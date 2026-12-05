// Firebase store: Authentication + Cloud Firestore (Spark / free plan).
import { isDnscEmail, todayStr, notificationsFor } from "./util.js";
import { SETTINGS } from "./config.js";

const V = "10.14.1";
const base = `https://www.gstatic.com/firebasejs/${V}/`;

export async function createStore(config) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, onSnapshot, writeBatch, runTransaction, serverTimestamp } = F;

  const ms = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v);
  const fromDoc = (d) => {
    const o = { id: d.id, ...d.data({ serverTimestamps: "estimate" }) };
    for (const k of ["createdAt", "updatedAt", "lastLoginAt"]) if (k in o) o[k] = ms(o[k]);
    return o;
  };
  const watchQuery = (q, cb, map = (x) => x) =>
    onSnapshot(q, (snap) => cb(map(snap.docs.map(fromDoc))), (err) => console.error("Firestore listen error:", err));
  const mapUser = (u) => ({ uid: u.uid, email: (u.email || "").toLowerCase(), name: u.displayName || "", photoURL: u.photoURL || "", emailVerified: u.emailVerified });
  const need = (cond, code) => { if (!cond) throw Object.assign(new Error(code), { code }); };

  return {
    mode: "firebase",

    // ── Authentication ──────────────────────────────
    onAuthChanged: (cb) => A.onAuthStateChanged(auth, (u) => cb(u ? mapUser(u) : null)),
    async signInGoogle() {
      const provider = new A.GoogleAuthProvider();
      provider.setCustomParameters({ hd: SETTINGS.allowedDomain, prompt: "select_account" });
      const cred = await A.signInWithPopup(auth, provider);
      if (!isDnscEmail(cred.user.email)) { await A.signOut(auth); throw Object.assign(new Error("domain"), { code: "domain" }); }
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
    async resendVerification() { if (auth.currentUser) await A.sendEmailVerification(auth.currentUser); },
    async refreshAuth() {
      if (!auth.currentUser) return null;
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      return mapUser(auth.currentUser);
    },
    async resetPassword(email) { need(isDnscEmail(email), "domain"); await A.sendPasswordResetEmail(auth, email.trim()); },
    signOut: () => A.signOut(auth),

    // ── Profiles ────────────────────────────────────
    async ensureProfile(au) {
      const ref = doc(db, "users", au.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) return fromDoc(snap);
      // A faculty/admin account exists only if an admin added this email to the roster.
      let role = "student", r = null;
      const rs = await getDoc(doc(db, "roster", au.email));
      if (rs.exists()) { r = rs.data(); role = r.role; }
      const profile = {
        uid: au.uid, email: au.email, name: au.name || r?.name || au.email.split("@")[0], role, active: true,
        department: r?.department || "", office: "", yearSection: "", photoURL: au.photoURL || "", createdAt: serverTimestamp(),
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
        for (const s of list.slice(i, i + 400)) { const { id, ...rest } = s; b.set(doc(db, "slots", id), rest); }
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
        slotId: slot.id, facultyId: slot.facultyId, facultyName: slot.facultyName, studentId: profile.uid, studentName: profile.name,
        studentEmail: profile.email, yearSection: profile.yearSection || "", date: slot.date, start: slot.start, end: slot.end,
        mode: slot.mode, location: slot.location || "", topic, notes: notes || "", status: "pending", facultyNote: "",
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
      if (status === "cancelled") { patch.cancelledBy = actor.role; patch.cancelNote = note; }
      b.update(doc(db, "appointments", appt.id), patch);
      const slotRef = doc(db, "slots", appt.slotId);
      if (status === "declined" || (status === "cancelled" && actor.role === "student")) b.update(slotRef, { status: "open", bookedBy: null, appointmentId: null });
      else if (status === "cancelled") b.update(slotRef, { status: "closed", bookedBy: null, appointmentId: null });
      for (const n of notificationsFor(status, appt, actor.role, note))
        b.set(doc(collection(db, "notifications")), { ...n, fromId: actor.uid, read: false, createdAt: serverTimestamp() });
      await b.commit();
    },

    // ── Notifications ───────────────────────────────
    watchNotifications: (uid, cb) =>
      watchQuery(query(collection(db, "notifications"), where("userId", "==", uid)), cb, (l) => l.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 40)),
    markRead: (id) => updateDoc(doc(db, "notifications", id), { read: true }),
    async markAllRead(uid) {
      const snap = await getDocs(query(collection(db, "notifications"), where("userId", "==", uid), where("read", "==", false)));
      const b = writeBatch(db); snap.docs.forEach((d) => b.update(d.ref, { read: true })); await b.commit();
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
      // If this person already signed in as a student, promote them now.
      const existing = await getDocs(query(collection(db, "users"), where("email", "==", email)));
      for (const d of existing.docs) await updateDoc(d.ref, { role: entry.role, department: entry.department });
    },
    async removeRoster(email) {
      await deleteDoc(doc(db, "roster", email));
      const existing = await getDocs(query(collection(db, "users"), where("email", "==", email)));
      for (const d of existing.docs) await updateDoc(d.ref, { role: "student" });
    },
    setUserActive: (uid, active) => updateDoc(doc(db, "users", uid), { active }),
  };
}
