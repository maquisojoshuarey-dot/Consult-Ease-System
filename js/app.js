import { firebaseConfig, isFirebaseConfigured, SETTINGS } from "./config.js";
import { $, $$, esc, icon, avatar, firstName, isDnscEmail, friendlyError, relTime, apptStart, fmtDay, fmtTime } from "./util.js";
import { toast, modal } from "./ui.js";
import { landingView, authView, verifyView, disabledView } from "./views-public.js";
import { dashboardView, appointmentsView, profileView } from "./views-shared.js";
import { findView } from "./views-student.js";
import { availabilityView } from "./views-faculty.js";
import { adminView } from "./views-admin.js";

const main = $("#main"), header = $("#site-header"), footer = $("#site-footer");

const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#1F7A4D"/><path d="M9 21c0-7 4.500-11 14-11 0 9-5 13-12 13l-2 3z" fill="#F5F8F2"/><path d="M12 20c2-3 4-5 7-6" stroke="#1F7A4D" stroke-width="1.800" stroke-linecap="round" fill="none"/></svg>`;

// Wrapped so it can be bundled into a classic script (works when opened from file://).
(async () => {
// ── Boot: pick the Firebase store or the offline demo store ─────────
let store;
try {
  store = isFirebaseConfigured
    ? await (await import("./store-firebase.js")).createStore(firebaseConfig)
    : (await import("./store-demo.js")).createStore();
} catch (e) {
  console.error(e);
  main.innerHTML = `<div class="boot"><h1>Can’t start ConsultEase</h1><p>The Firebase libraries couldn’t load. Check your internet connection and refresh the page.</p></div>`;
  throw e;
}

const state = { phase: "loading", authUser: null, profile: null, appts: [], notifs: [], listeners: new Set() };
const emitState = () => state.listeners.forEach((f) => f());
const subscribe = (fn) => { state.listeners.add(fn); return () => state.listeners.delete(fn); };
const navigate = (path) => { if (location.hash === "#/" + path) route(); else location.hash = "#/" + path; };
const ctx = { store, state, get main() { return main; }, navigate, toast, modal, subscribe, setTextSize };

let sessionUnsubs = [];
let cleanupView = null;
let authNotice = "";

// ── Auth lifecycle ──────────────────────────────────────────────
store.onAuthChanged(async (au) => {
  sessionUnsubs.forEach((u) => u()); sessionUnsubs = [];
  state.profile = null; state.appts = []; state.notifs = [];
  if (!au) { state.authUser = null; state.phase = "out"; return refresh(); }

  // Defence in depth: refuse anything that isn't a DNSC address, even if the provider allowed it.
  if (!isDnscEmail(au.email)) {
    authNotice = friendlyError({ code: "domain" });
    await store.signOut(); return;
  }
  state.authUser = au;
  if (!au.emailVerified) { state.phase = "verify"; return refresh(); }

  try {
    const profile = await store.ensureProfile(au);
    if (profile.active === false) { state.profile = profile; state.phase = "disabled"; return refresh(); }
    state.profile = profile;
    state.phase = "ready";
    sessionUnsubs.push(
      store.watchProfile(au.uid, (p) => {
        if (!p) return;
        const roleChanged = state.profile && p.role !== state.profile.role;
        state.profile = p;
        if (p.active === false) { state.phase = "disabled"; refresh(); }
        else if (roleChanged) { refresh(); toast(`Your account is now ${p.role}.`); }
        else emitState();
      }),
      store.watchAppointments(profile, (l) => { state.appts = l; emitState(); checkReminders(); }),
      store.watchNotifications(au.uid, onNotifs),
    );
    refresh();
    if (profile.role === "student" && !profile.yearSection) askYearSection();
  } catch (e) {
    console.error(e);
    state.phase = "error"; state.error = friendlyError(e); refresh();
  }
});

function refresh() { renderChrome(); route(); }

// ── Chrome: header, footer, demo banner ─────────────────────────
function renderChrome() {
  const banner = $("#demo-banner");
  if (store.mode === "demo") {
    banner.hidden = false;
    banner.innerHTML = `<div class="wrap"><span><strong>Demo mode.</strong> Data is saved only in this browser. Add your Firebase keys in <code>js/firebase-config.js</code> to go live.</span><button class="link-btn" id="reset-demo">Reset demo data</button></div>`;
    $("#reset-demo").onclick = () => { store.reset(); toast("Demo data reset."); };
  }
  if (state.phase === "ready") renderAppHeader(); else renderPublicHeader();
  footer.innerHTML = state.phase === "ready"
    ? `<div class="wrap foot-min"><span>ConsultEase · Davao del Norte State College · Institute of Computing</span></div>`
    : `<div class="foot-public">
        <div class="wrap foot-grid">
          <div><a class="brand" href="#/">${LOGO}<span>ConsultEase</span></a>
            <p class="foot-note">Consultation scheduling for BSIT students and Institute of Computing faculty of Davao del Norte State College.</p></div>
          <div><h2 class="foot-h">Project team</h2><p class="foot-note">IT 415 · BSIT-3F<br>Boleche, Cuerpo, Derla, Maquiso, Quiber</p></div>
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
    if (location.hash !== "#/" && location.hash !== "") { location.hash = "#/"; setTimeout(go, 60); } else go();
  }));
}

const NAV = {
  student: [["dashboard", "home", "Home"], ["find", "search", "Find faculty"], ["appointments", "calendar", "Appointments"]],
  faculty: [["dashboard", "home", "Home"], ["availability", "clock", "My availability"], ["appointments", "calendar", "Appointments"]],
  admin: [["dashboard", "home", "Overview"], ["admin", "users", "Accounts"], ["appointments", "calendar", "Appointments"]],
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
    other.hidden = true; $(`[aria-expanded]`, other.parentElement)?.setAttribute("aria-expanded", "false");
    pop.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    if (open) { (pop.querySelector("a,button") || pop).focus?.(); }
  };
  bell.onclick = (e) => { e.stopPropagation(); ub.setAttribute("aria-expanded", "false"); um.hidden = true; toggle(bell, panel, um); drawNotifs(); };
  ub.onclick = (e) => { e.stopPropagation(); bell.setAttribute("aria-expanded", "false"); panel.hidden = true; toggle(ub, um, panel); };
  document.onclick = (e) => {
    if (!e.target.closest("#notif-panel,#usermenu")) { panel.hidden = true; um.hidden = true; bell.setAttribute("aria-expanded", "false"); ub.setAttribute("aria-expanded", "false"); }
  };
  document.onkeydown = (e) => { if (e.key === "Escape" && (!panel.hidden || !um.hidden)) { const was = !panel.hidden ? bell : ub; panel.hidden = true; um.hidden = true; bell.setAttribute("aria-expanded", "false"); ub.setAttribute("aria-expanded", "false"); was.focus(); } };
  $("#signout").onclick = () => store.signOut();
  $("#textsize").onclick = (e) => { e.stopPropagation(); setTextSize(true); };
  setTextSize(false);
  drawNotifs();
}

// ── Text size (accessibility) ───────────────────────────────────
const SIZES = [["Normal", 100], ["Large", 115], ["Largest", 130]];
function setTextSize(advance) {
  let i = 0; try { i = Number(localStorage.getItem("ce-size") || 0); } catch {}
  if (advance) { i = (i + 1) % SIZES.length; try { localStorage.setItem("ce-size", i); } catch {} }
  document.documentElement.style.fontSize = SIZES[i][1] + "%";
  const v = $("#textsize-val"); if (v) v.textContent = SIZES[i][0];
}
setTextSize(false);

// ── Notifications ───────────────────────────────────────────────
let seenNotif = null;
function onNotifs(list) {
  state.notifs = list;
  const fresh = seenNotif ? list.filter((n) => !seenNotif.has(n.id) && !n.read) : [];
  seenNotif = new Set(list.map((n) => n.id));
  for (const n of fresh) {
    toast(n.title + " – " + n.message.slice(0, 80));
    if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(n.title, { body: n.message });
  }
  drawNotifs(); emitState();
}

function drawNotifs() {
  const count = $("#bell-count"); if (!count) return;
  const unread = state.notifs.filter((n) => !n.read).length;
  count.hidden = !unread; count.textContent = unread > 9 ? "9+" : unread;
  $("#bell").setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
  const panel = $("#notif-panel");
  panel.innerHTML = `<div class="pop-head"><h2>Notifications</h2>${unread ? `<button class="link-btn" id="read-all">Mark all as read</button>` : ""}</div>
    <ul class="notif-list">${state.notifs.length ? state.notifs.map((n) => `
      <li><button class="notif-item ${n.read ? "" : "unread"}" data-id="${esc(n.id)}"><span class="dot" aria-hidden="true"></span>
        <span><strong>${esc(n.title)}</strong><span class="n-msg">${esc(n.message)}</span><span class="n-time">${esc(relTime(n.createdAt))}${n.read ? "" : " · unread"}</span></span></button></li>`).join("")
      : `<li class="empty-sm">Nothing yet. Booking requests and updates will show up here.</li>`}</ul>`;
  $("#read-all")?.addEventListener("click", () => store.markAllRead(state.profile.uid));
  $$(".notif-item", panel).forEach((b) => b.addEventListener("click", () => { store.markRead(b.dataset.id); panel.hidden = true; $("#bell").setAttribute("aria-expanded", "false"); navigate("appointments"); }));
}

// Client-side reminders (no paid backend needed): created when the app is open.
const sent = new Set();
function checkReminders() {
  if (state.phase !== "ready") return;
  const now = Date.now(), p = state.profile;
  for (const a of state.appts) {
    if (a.status !== "confirmed") continue;
    const diff = apptStart(a).getTime() - now;
    if (diff <= 0 || diff > 86400000) continue;
    const kind = diff <= 3600000 ? "r1" : "r24";
    const key = `rem_${a.id}_${kind}_${p.uid}`;
    if (sent.has(key)) continue; sent.add(key);
    const other = p.role === "student" ? a.facultyName : `${a.studentName} (${a.yearSection || "BSIT"})`;
    store.notifySelf(p.uid, key, {
      type: "reminder", apptId: a.id,
      title: kind === "r1" ? "Consultation starts within the hour" : "Consultation coming up",
      message: `${other} · ${fmtDay(a.date)} at ${fmtTime(a.start)}${a.location ? " · " + a.location : ""}.`,
    }).catch(() => {});
  }
}
setInterval(checkReminders, 60000);

// First-time student profile
function askYearSection() {
  modal({
    title: "Which class are you in?",
    body: `<p>Faculty see this when you request a consultation.</p>
      <form id="ys-form" class="form-grid">
        <div class="field"><label for="ys-year">Year level</label><select id="ys-year" required><option value="">Choose…</option>${[1, 2, 3, 4].map((y) => `<option>${y}</option>`).join("")}</select></div>
        <div class="field"><label for="ys-sec">Section</label><select id="ys-sec" required><option value="">Choose…</option>${"ABCDEFGH".split("").map((s) => `<option>${s}</option>`).join("")}</select></div>
        <button class="btn btn-primary full" type="submit">Save</button></form>`,
    setup(el, close) {
      el.addEventListener("cancel", (e) => e.preventDefault());
      el.querySelector("[data-close]").hidden = true;
      el.querySelector("#ys-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const ys = `BSIT-${el.querySelector("#ys-year").value}${el.querySelector("#ys-sec").value}`;
        try { await store.updateProfile(state.profile.uid, { yearSection: ys }); state.profile = { ...state.profile, yearSection: ys }; close(); toast("Saved."); } catch (err) { toast(friendlyError(err), "error"); }
      });
    },
  });
}

// ── Router ──────────────────────────────────────────────────────
const VIEWS = {
  dashboard: dashboardView, appointments: appointmentsView, profile: profileView,
  find: findView, availability: availabilityView, admin: adminView,
};
const ROLE_ROUTES = { student: ["dashboard", "find", "appointments", "profile"], faculty: ["dashboard", "availability", "appointments", "profile"], admin: ["dashboard", "admin", "appointments", "profile"] };

function route() {
  cleanupView?.(); cleanupView = null;
  const [path, qs] = location.hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(qs || "");
  let view, name = path;

  switch (state.phase) {
    case "loading": return;
    case "verify": view = verifyView; name = "verify"; break;
    case "disabled": view = disabledView; name = "disabled"; break;
    case "error": main.innerHTML = `<div class="boot"><h1>We couldn’t load your account</h1><p>${esc(state.error)}</p><button class="btn btn-primary" id="retry">Try again</button> <button class="btn btn-ghost" id="out">Sign out</button></div>`; $("#retry").onclick = () => location.reload(); $("#out").onclick = () => store.signOut(); return;
    case "out":
      if (path === "auth") { view = authView; } else { view = landingView; name = ""; if (path) { location.replace("#/"); return; } }
      break;
    default: {
      const allowed = ROLE_ROUTES[state.profile.role];
      if (!allowed.includes(path)) { location.replace("#/dashboard"); return; }
      view = VIEWS[path];
    }
  }
  main.innerHTML = "";
  document.title = `${{ "": "Book faculty consultations", auth: "Sign in", verify: "Verify your email", disabled: "Account disabled", dashboard: "Home", find: "Find faculty", availability: "My availability", appointments: "Appointments", profile: "Profile", admin: "Accounts" }[name] || "ConsultEase"} – ConsultEase`;
  $$("#nav a").forEach((a) => { if (a.dataset.nav === path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const viewEl = document.createElement("div");
  main.append(viewEl); // fresh container per view so event listeners never pile up
  cleanupView = view({ ...ctx, main: viewEl, params, notice: authNotice }) || null;
  authNotice = "";
  if (state.phase === "ready" || path === "auth") { const h = main.querySelector("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

})();
