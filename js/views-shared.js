import { $, $$, esc, icon, avatar, firstName, fmtDay, fmtRange, fmtFull, toDate, todayStr, apptStart, isPast, isActiveUpcoming, effectiveStatus, STATUS, downloadICS, friendlyError } from "./util.js";
import { toast, confirmDialog } from "./ui.js";

// ── Appointment card + actions (shared by dashboard & appointments) ──
export function apptCard(a, role, { actions = true } = {}) {
  const st = effectiveStatus(a), meta = STATUS[st];
  const who = role === "student" ? a.facultyName : role === "faculty" ? a.studentName : `${a.studentName} with ${a.facultyName}`;
  const d = toDate(a.date);
  const where = a.mode === "online" ? `${icon("video")}Online${a.location ? " · " + esc(a.location) : ""}` : `${icon("pin")}${esc(a.location || "In person")}`;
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
    role !== "student" && a.notes ? `<p class="quote"><span>Student’s note</span>${esc(a.notes)}</p>` : "",
    role === "student" && a.notes ? `<p class="quote"><span>Your note</span>${esc(a.notes)}</p>` : "",
    a.facultyNote ? `<p class="quote"><span>Faculty note</span>${esc(a.facultyNote)}</p>` : "",
    a.cancelNote ? `<p class="quote"><span>Cancellation note</span>${esc(a.cancelNote)}</p>` : "",
  ].join("");
  return `<li class="appt ${st}"><div class="datebox" aria-hidden="true"><span class="dd">${d.getDate()}</span><span class="mm">${d.toLocaleDateString("en-PH", { month: "short" })}</span></div>
    <div class="appt-main">
      <h3>${esc(who)} <span class="badge ${meta.cls}">${meta.label}</span></h3>
      <p class="meta"><span>${esc(fmtDay(a.date))} · ${esc(fmtRange(a.start, a.end))}</span><span class="where">${where}</span></p>
      <p class="topic">${esc(a.topic)}${role === "faculty" && a.yearSection ? ` · ${esc(a.yearSection)}` : ""}</p>${notes}
    </div>${btns.length ? `<div class="appt-actions">${btns.join("")}</div>` : ""}</li>`;
}

export function bindApptActions(root, ctx) {
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const { store, state } = ctx, p = state.profile;
    const a = state.appts.find((x) => x.id === b.dataset.id); if (!a) return;
    const actor = { role: p.role, uid: p.uid };
    const run = async (status, note, msg) => {
      b.disabled = true;
      try { await store.updateAppointment(a, status, { note, actor }); toast(msg); } catch (err) { toast(friendlyError(err), "error"); b.disabled = false; }
    };
    switch (b.dataset.act) {
      case "ics": return downloadICS(a);
      case "confirm": return run("confirmed", "", "Confirmed. The student has been notified.");
      case "complete": return run("completed", "", "Marked as completed.");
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

const empty = (title, text, cta = "") => `<div class="empty"><svg class="empty-art" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--mint)"/><path d="M18 40c0-12 8-20 24-20 0 15-9 22-21 22l-3 4z" fill="var(--fern)"/><path d="M23 38c3-5 7-8 12-10" stroke="var(--mint)" stroke-width="2.500" stroke-linecap="round" fill="none"/></svg><h3>${title}</h3><p>${text}</p>${cta}</div>`;
export { empty };

const stat = (n, label) => `<div class="stat"><span class="stat-n">${n}</span><span class="stat-l">${label}</span></div>`;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

// ── Dashboard ───────────────────────────────────────────────────
export function dashboardView(ctx) {
  const { main, state, store, subscribe } = ctx;
  const role = state.profile.role;
  main.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>${greeting()}, ${esc(firstName(state.profile.name))}</h1><p class="muted">${esc(fmtFull(todayStr()))}</p></div><div id="head-cta"></div></div><div id="dash"></div></div>`;
  bindApptActions(main, ctx);
  const dash = $("#dash", main);
  let slots = [], users = [], roster = [];
  const unsubs = [subscribe(draw)];
  if (role === "student") unsubs.push(store.watchSlots((l) => { slots = l; draw(); }));
  if (role === "faculty") unsubs.push(store.watchOwnSlots(state.profile.uid, (l) => { slots = l; draw(); }));
  if (role === "admin") unsubs.push(store.watchAllUsers((l) => { users = l; draw(); }), store.watchRoster((l) => { roster = l; draw(); }));

  function draw() {
    const A = state.appts, now = new Date();
    const upcoming = A.filter(isActiveUpcoming).sort((a, b) => apptStart(a) - apptStart(b));
    const pending = A.filter((a) => a.status === "pending" && !isPast(a));
    if (role === "student") {
      $("#head-cta", main).innerHTML = `<a class="btn btn-primary" href="#/find">${icon("search")}Find a slot</a>`;
      const free = slots.filter((s) => s.date === todayStr() && s.status === "open" && toDate(s.date, s.start) > now).sort((a, b) => a.start.localeCompare(b.start));
      dash.innerHTML = `<div class="stats">${stat(upcoming.length, "Upcoming")}${stat(pending.length, "Waiting for approval")}${stat(A.filter((a) => a.status === "completed" || effectiveStatus(a) === "ended").length, "Consultations held")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Next consultation</h2><a href="#/appointments">All appointments</a></div>
          ${upcoming[0] ? `<ul class="appt-list">${apptCard(upcoming[0], role)}</ul>` : empty("Nothing booked yet", "Find a faculty member’s open slot and request a time.", `<a class="btn btn-primary btn-sm" href="#/find">Find faculty</a>`)}</section>
        <section class="panel"><div class="panel-head"><h2>Free later today</h2><a href="#/find">See all slots</a></div>
          ${free.length ? `<ul class="mini-list">${free.slice(0, 6).map((s) => `<li>${avatar(s.facultyName, "sm")}<span><strong>${esc(s.facultyName)}</strong><span class="muted">${esc(fmtRange(s.start, s.end))}</span></span><a class="btn btn-ghost btn-sm" href="#/find">View</a></li>`).join("")}</ul>` : empty("No open slots left today", "Check tomorrow or later in the week.")}</section></div>`;
    } else if (role === "faculty") {
      $("#head-cta", main).innerHTML = `<a class="btn btn-primary" href="#/availability">${icon("plus")}Add availability</a>`;
      const today = upcoming.filter((a) => a.status === "confirmed" && a.date === todayStr());
      const openAhead = slots.filter((s) => s.status === "open" && toDate(s.date, s.end) > now).length;
      dash.innerHTML = `<div class="stats">${stat(pending.length, "Requests to review")}${stat(today.length, "Confirmed today")}${stat(openAhead, "Open slots ahead")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Requests to review</h2></div>
          ${pending.length ? `<ul class="appt-list">${pending.sort((a, b) => apptStart(a) - apptStart(b)).map((a) => apptCard(a, role)).join("")}</ul>` : empty("You’re all caught up", "New requests from students will show up here.")}</section>
        <section class="panel"><div class="panel-head"><h2>Today’s schedule</h2><a href="#/appointments">All appointments</a></div>
          ${today.length ? `<ul class="appt-list">${today.map((a) => apptCard(a, role)).join("")}</ul>` : empty("No consultations today", openAhead ? "Your open slots are visible to students." : "Publish some consultation hours so students can book you.", openAhead ? "" : `<a class="btn btn-primary btn-sm" href="#/availability">Add availability</a>`)}</section></div>`;
    } else {
      $("#head-cta", main).innerHTML = `<a class="btn btn-primary" href="#/admin">${icon("users")}Manage accounts</a>`;
      const students = users.filter((u) => u.role === "student").length;
      const facultyN = roster.filter((r) => r.role === "faculty").length;
      const counts = ["pending", "confirmed", "completed", "declined", "cancelled"].map((s) => [s, A.filter((a) => a.status === s).length]);
      const max = Math.max(1, ...counts.map((c) => c[1]));
      dash.innerHTML = `<div class="stats four">${stat(facultyN, "Faculty accounts")}${stat(students, "Students signed up")}${stat(A.length, "Appointments")}${stat(counts[0][1], "Waiting for approval")}</div>
        <div class="two-col"><section class="panel"><div class="panel-head"><h2>Appointments by status</h2></div>
          <ul class="bars">${counts.map(([s, n]) => `<li><span>${STATUS[s].label}</span><span class="bar"><i class="${STATUS[s].cls}" style="width:${(n / max) * 100}%"></i></span><b>${n}</b></li>`).join("")}</ul></section>
        <section class="panel"><div class="panel-head"><h2>Latest requests</h2><a href="#/appointments">View all</a></div>
          ${A.length ? `<ul class="appt-list">${[...A].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 4).map((a) => apptCard(a, "admin", { actions: false })).join("")}</ul>` : empty("No appointments yet", "They’ll appear here once students start booking.")}</section></div>`;
    }
  }
  draw();
  return () => unsubs.forEach((u) => u());
}

// ── Appointments & history ──────────────────────────────────────
export function appointmentsView(ctx) {
  const { main, state, subscribe } = ctx;
  const role = state.profile.role;
  let tab = "upcoming", status = "all", q = "";
  main.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Appointments</h1><p class="muted">${role === "admin" ? "Every consultation across the Institute." : "Your upcoming consultations and your history."}</p></div></div>
    <div class="tabs" role="tablist" aria-label="Appointments">
      <button role="tab" class="tab" id="t-up" aria-selected="true" aria-controls="list" data-tab="upcoming">Upcoming <span class="count-pill" id="c-up"></span></button>
      <button role="tab" class="tab" id="t-hi" aria-selected="false" aria-controls="list" data-tab="history" tabindex="-1">History <span class="count-pill" id="c-hi"></span></button></div>
    <div class="filters" id="filters" hidden>
      <div class="field inline"><label for="f-status">Status</label><select id="f-status"><option value="all">All</option><option value="completed">Completed</option><option value="ended">Ended (confirmed)</option><option value="declined">Declined</option><option value="cancelled">Cancelled</option><option value="expired">Expired</option></select></div>
      <div class="field inline grow"><label for="f-q">Search</label><input id="f-q" type="search" placeholder="${role === "student" ? "Faculty or topic" : "Student or topic"}"></div></div>
    <div id="list" role="tabpanel" aria-live="polite"></div></div>`;
  bindApptActions(main, ctx);

  const tabs = $$("[role=tab]", main);
  const setTab = (t) => { tab = t.dataset.tab; tabs.forEach((x) => { x.setAttribute("aria-selected", x === t); x.tabIndex = x === t ? 0 : -1; }); $("#filters", main).hidden = tab !== "history"; draw(); };
  tabs.forEach((t) => { t.onclick = () => setTab(t); t.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = tabs[(tabs.indexOf(t) + 1) % 2]; setTab(n); n.focus(); } }; });
  $("#f-status", main).onchange = (e) => { status = e.target.value; draw(); };
  $("#f-q", main).oninput = (e) => { q = e.target.value.toLowerCase(); draw(); };

  function draw() {
    const A = state.appts;
    const up = A.filter(isActiveUpcoming).sort((a, b) => apptStart(a) - apptStart(b));
    const hi = A.filter((a) => !isActiveUpcoming(a)).sort((a, b) => apptStart(b) - apptStart(a));
    $("#c-up", main).textContent = up.length; $("#c-hi", main).textContent = hi.length;
    let list = tab === "upcoming" ? up : hi.filter((a) => (status === "all" || effectiveStatus(a) === status) && (!q || [a.facultyName, a.studentName, a.topic].join(" ").toLowerCase().includes(q)));
    $("#list", main).setAttribute("aria-labelledby", tab === "upcoming" ? "t-up" : "t-hi");
    $("#list", main).innerHTML = list.length ? `<ul class="appt-list panel flush">${list.map((a) => apptCard(a, role)).join("")}</ul>`
      : tab === "upcoming" ? empty("No upcoming consultations", role === "student" ? "Request a slot to get started." : "Requests and confirmed consultations will appear here.", role === "student" ? `<a class="btn btn-primary btn-sm" href="#/find">Find faculty</a>` : "")
      : empty("No history to show", hi.length ? "Try a different filter." : "Finished, declined and cancelled consultations are kept here.");
  }
  draw();
  return subscribe(draw);
}

// ── Profile ─────────────────────────────────────────────────────
export function profileView({ main, state, store, toast, setTextSize }) {
  const p = state.profile, isStu = p.role === "student", isFac = p.role === "faculty";
  const [yr, sec] = isStu && p.yearSection ? [p.yearSection.replace("BSIT-", "").slice(0, 1), p.yearSection.slice(-1)] : ["", ""];
  const notifSupported = "Notification" in window;
  main.innerHTML = `<div class="wrap page narrow"><div class="page-head"><div><h1>Profile and settings</h1></div></div>
    <form class="panel form-grid" id="pf" novalidate>
      <div class="field full"><label for="p-name">Full name</label><input id="p-name" required value="${esc(p.name)}" autocomplete="name"></div>
      <div class="field full"><label for="p-email">DNSC email</label><input id="p-email" value="${esc(p.email)}" disabled aria-describedby="p-email-h"><p class="hint" id="p-email-h">Your email and role can’t be changed here. Role: <strong>${esc(p.role)}</strong>.</p></div>
      ${isStu ? `<div class="field"><label for="p-yr">Year level</label><select id="p-yr" required>${[1, 2, 3, 4].map((y) => `<option ${String(y) === yr ? "selected" : ""}>${y}</option>`).join("")}</select></div>
      <div class="field"><label for="p-sec">Section</label><select id="p-sec" required>${"ABCDEFGH".split("").map((s) => `<option ${s === sec ? "selected" : ""}>${s}</option>`).join("")}</select></div>` : ""}
      ${isFac ? `<div class="field"><label for="p-dept">Department</label><input id="p-dept" value="${esc(p.department || "Institute of Computing")}"></div>
      <div class="field"><label for="p-office">Office or room</label><input id="p-office" value="${esc(p.office || "")}" placeholder="e.g. IC Faculty Room 2"></div>` : ""}
      <div class="full"><button class="btn btn-primary" type="submit">Save changes</button></div></form>
    <section class="panel"><h2>Alerts on this device</h2><p class="muted">In-app notifications are always on. You can also get a desktop or phone alert when ConsultEase is open in the background.</p>
      <button class="btn btn-ghost" id="alerts" ${notifSupported ? "" : "disabled"}>${!notifSupported ? "Not supported in this browser" : Notification.permission === "granted" ? "Browser alerts are on" : "Turn on browser alerts"}</button>
      <h2 class="mt">Display</h2><p class="muted">Make text bigger across the app.</p><button class="btn btn-ghost" id="size">${icon("text")}Change text size</button></section></div>`;
  $("#pf", main).onsubmit = async (e) => {
    e.preventDefault();
    const name = $("#p-name", main).value.trim(); if (!name) { toast("Enter your name.", "error"); return; }
    const patch = { name };
    if (isStu) patch.yearSection = `BSIT-${$("#p-yr", main).value}${$("#p-sec", main).value}`;
    if (isFac) { patch.department = $("#p-dept", main).value.trim(); patch.office = $("#p-office", main).value.trim(); }
    try { await store.updateProfile(p.uid, patch); toast("Profile saved."); } catch (err) { toast(friendlyError(err), "error"); }
  };
  $("#alerts", main).onclick = async (e) => { if (!notifSupported) return; const r = await Notification.requestPermission(); e.target.textContent = r === "granted" ? "Browser alerts are on" : "Alerts are blocked in your browser settings"; };
  $("#size", main).onclick = () => { setTextSize(true); };
}
