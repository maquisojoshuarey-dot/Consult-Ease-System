import { $, $$, esc, icon, avatar, isDnscEmail, friendlyError } from "./util.js";
import { SETTINGS } from "./config.js";
import { confirmDialog } from "./ui.js";
import { empty } from "./views-shared.js";

export function adminView(ctx) {
  const { main, store, state, toast } = ctx;
  let roster = [], users = [], tab = "staff", q = "";

  main.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Accounts</h1><p class="muted">Faculty and admin access is granted here, by email. Students sign up on their own.</p></div></div>
    <div class="tabs" role="tablist" aria-label="Account types">
      <button role="tab" class="tab" id="t-staff" aria-selected="true" aria-controls="panel" data-tab="staff">Faculty and admins</button>
      <button role="tab" class="tab" id="t-stu" aria-selected="false" aria-controls="panel" data-tab="students" tabindex="-1">Students</button></div>
    <div id="panel" role="tabpanel" aria-labelledby="t-staff"></div></div>`;

  const tabs = $$("[role=tab]", main);
  const setTab = (t) => { tab = t.dataset.tab; q = ""; tabs.forEach((x) => { x.setAttribute("aria-selected", x === t); x.tabIndex = x === t ? 0 : -1; }); $("#panel", main).setAttribute("aria-labelledby", t.id); buildPanel(); };
  tabs.forEach((t) => { t.onclick = () => setTab(t); t.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = tabs[(tabs.indexOf(t) + 1) % 2]; setTab(n); n.focus(); } }; });

  function buildPanel() {
    const panel = $("#panel", main);
    if (tab === "staff") {
      panel.innerHTML = `<div class="avail-grid"><form class="panel form-grid" id="rf" novalidate>
        <h2 class="full">Register a faculty member</h2>
        <div class="field full"><label for="r-name">Full name</label><input id="r-name" required placeholder="e.g. Prof. Juan Dela Cruz" autocomplete="off"></div>
        <div class="field full"><label for="r-email">DNSC email</label><input id="r-email" type="email" required placeholder="name@${esc(SETTINGS.allowedDomain)}" autocomplete="off" aria-describedby="r-email-h"><p class="hint" id="r-email-h">They get faculty access the first time they sign in with this email.</p></div>
        <div class="field"><label for="r-dept">Department</label><input id="r-dept" value="Institute of Computing"></div>
        <div class="field"><label for="r-role">Access</label><select id="r-role"><option value="faculty">Faculty</option><option value="admin">Admin</option></select></div>
        <div class="full"><button class="btn btn-primary" type="submit">${icon("plus")}Register account</button></div></form>
        <section aria-labelledby="rl-t"><div class="panel-head plain"><h2 id="rl-t">Registered accounts</h2></div><div id="list"></div></section></div>`;
      $("#rf", main).onsubmit = async (e) => {
        e.preventDefault();
        const name = $("#r-name", main).value.trim(), email = $("#r-email", main).value.trim().toLowerCase();
        if (!name) return toast("Enter the person’s name.", "error");
        if (!isDnscEmail(email)) return toast(`Use an email ending in @${SETTINGS.allowedDomain}.`, "error");
        if (roster.some((r) => r.email === email)) return toast("That email is already registered.", "error");
        try { await store.addRoster({ name, email, department: $("#r-dept", main).value.trim(), role: $("#r-role", main).value }, { uid: state.profile.uid }); toast(`${name} registered. They can sign in now.`); e.target.reset(); $("#r-dept", main).value = "Institute of Computing"; }
        catch (err) { toast(friendlyError(err), "error"); }
      };
    } else {
      panel.innerHTML = `<div class="panel flush-top"><div class="field"><label for="s-q">Search students</label><input id="s-q" type="search" placeholder="Name, email or section"></div></div><div id="list"></div>`;
      $("#s-q", main).oninput = (e) => { q = e.target.value.toLowerCase(); drawList(); };
    }
    drawList();
  }

  function drawList() {
    const el = $("#list", main); if (!el) return;
    if (tab === "staff") {
      el.innerHTML = roster.length ? `<ul class="people panel flush">${[...roster].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
        const u = users.find((x) => x.email === r.email);
        const self = r.email === state.profile.email;
        return `<li>${avatar(r.name)}<div class="who"><strong>${esc(r.name)}</strong><span class="muted">${esc(r.email)} · ${esc(r.department || "")}</span></div>
          <span class="badge ${r.role === "admin" ? "done" : "ok-soft"}">${r.role === "admin" ? "Admin" : "Faculty"}</span><span class="badge ${u ? "ok" : "warn"}">${u ? "Signed in" : "Waiting for first sign-in"}</span>
          ${self ? `<span class="muted small">You</span>` : `<button class="btn btn-ghost btn-sm danger" data-rm="${esc(r.email)}" data-name="${esc(r.name)}">Remove</button>`}</li>`;
      }).join("")}</ul>` : `<div class="panel">${empty("No faculty registered", "Add a faculty member’s DNSC email so they can sign in as faculty.")}</div>`;
    } else {
      const list = users.filter((u) => u.role === "student" && (!q || (u.name + u.email + (u.yearSection || "")).toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
      el.innerHTML = list.length ? `<ul class="people panel flush">${list.map((u) => `<li>${avatar(u.name)}<div class="who"><strong>${esc(u.name)}</strong><span class="muted">${esc(u.email)}${u.yearSection ? " · " + esc(u.yearSection) : ""}</span></div>
          <span class="badge ${u.active === false ? "bad" : "ok"}">${u.active === false ? "Disabled" : "Active"}</span>
          <button class="btn btn-ghost btn-sm ${u.active === false ? "" : "danger"}" data-toggle="${esc(u.uid)}" data-active="${u.active === false ? "1" : "0"}">${u.active === false ? "Enable" : "Disable"}</button></li>`).join("")}</ul>`
        : `<div class="panel">${empty("No students found", users.some((u) => u.role === "student") ? "Try a different search." : "Students appear here after they create an account.")}</div>`;
    }
  }

  main.addEventListener("click", async (e) => {
    const rm = e.target.closest("[data-rm]"), tg = e.target.closest("[data-toggle]");
    try {
      if (rm) {
        const r = await confirmDialog({ title: `Remove ${rm.dataset.name}?`, message: "They keep a student-level account but lose faculty access. Their published slots stay until they’re deleted.", confirmLabel: "Remove access", cancelLabel: "Keep", tone: "danger" });
        if (r) { await store.removeRoster(rm.dataset.rm); toast("Access removed."); }
      } else if (tg) {
        const enable = tg.dataset.active === "1";
        const r = enable || await confirmDialog({ title: "Disable this student?", message: "They won’t be able to use ConsultEase until you enable the account again.", confirmLabel: "Disable account", cancelLabel: "Cancel", tone: "danger" });
        if (r) { await store.setUserActive(tg.dataset.toggle, enable); toast(enable ? "Account enabled." : "Account disabled."); }
      }
    } catch (err) { toast(friendlyError(err), "error"); }
  });

  buildPanel();
  const unsubs = [store.watchRoster((l) => { roster = l; drawList(); }), store.watchAllUsers((l) => { users = l; drawList(); })];
  return () => unsubs.forEach((u) => u());
}
