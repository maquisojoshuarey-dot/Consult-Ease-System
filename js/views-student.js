import { $, $$, esc, icon, avatar, addDays, todayStr, toDate, fmtDay, fmtTime, fmtRange, fmtFull, overlaps, isActiveUpcoming, friendlyError } from "./util.js";
import { SETTINGS } from "./config.js";
import { modal } from "./ui.js";
import { empty } from "./views-shared.js";

export function findView(ctx) {
  const { main, store, state, toast, subscribe } = ctx;
  let faculty = [], slots = [];
  const f = { q: "", date: "any", mode: "any" };
  const expanded = new Set();
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayStr(), i));

  main.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>Find faculty</h1><p class="muted">Open consultation slots from Institute of Computing faculty. Times are shown in Philippine time.</p></div></div>
    <div class="filter-bar">
      <div class="field grow"><label for="q">Search faculty</label><input id="q" type="search" placeholder="Name or room" autocomplete="off"></div>
      <div class="field"><label for="mode">Meeting type</label><select id="mode"><option value="any">Online or in person</option><option value="in-person">In person</option><option value="online">Online</option></select></div></div>
    <fieldset class="day-chips"><legend>Day</legend><div class="chip-row" id="days"></div></fieldset>
    <div id="results" aria-live="polite"></div></div>`;

  $("#days", main).innerHTML = [["any", "Any day"], ...days.map((d) => [d, fmtDay(d)])]
    .map(([v, l]) => `<label class="chip-radio"><input type="radio" name="day" value="${v}" ${v === "any" ? "checked" : ""}><span>${esc(l)}</span></label>`).join("");
  $("#q", main).oninput = (e) => { f.q = e.target.value.toLowerCase(); draw(); };
  $("#mode", main).onchange = (e) => { f.mode = e.target.value; draw(); };
  $("#days", main).onchange = (e) => { f.date = e.target.value; draw(); };

  const unsubs = [store.watchFaculty((l) => { faculty = l; draw(); }), store.watchSlots((l) => { slots = l; draw(); }), subscribe(() => {})];

  function bookable(s) { return s.status === "open" && toDate(s.date, s.start).getTime() - Date.now() > SETTINGS.minLeadMinutes * 60000; }

  function draw() {
    const open = slots.filter((s) => bookable(s) && (f.date === "any" || s.date === f.date) && (f.mode === "any" || s.mode === f.mode));
    const now = new Date();
    const list = faculty.filter((u) => !f.q || (u.name + " " + (u.office || "")).toLowerCase().includes(f.q)).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) { $("#results", main).innerHTML = empty(faculty.length ? "No faculty match your search" : "No faculty are listed yet", faculty.length ? "Try a different name." : "Faculty appear here once the admin has registered them and they’ve signed in."); return; }
    const rows = list.map((u) => {
      const mine = open.filter((s) => s.facultyId === u.uid).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
      const nowOpen = slots.some((s) => s.facultyId === u.uid && s.status === "open" && s.date === todayStr() && toDate(s.date, s.start) <= now && toDate(s.date, s.end) > now);
      const byDay = {}; mine.forEach((s) => (byDay[s.date] ||= []).push(s));
      return { u, mine, nowOpen, html: `<section class="faculty ${mine.length ? "" : "dim"}" aria-labelledby="fh-${u.uid}">
        <div class="faculty-head">${avatar(u.name, "lg")}<div><h2 id="fh-${u.uid}">${esc(u.name)} ${nowOpen ? `<span class="badge ok live"><i></i>Available now</span>` : ""}</h2>
          <p class="muted">${esc(u.department || "Institute of Computing")}${u.office ? " · " + esc(u.office) : ""}</p></div>
          <span class="count-note">${mine.length ? `${mine.length} open slot${mine.length === 1 ? "" : "s"}` : ""}</span></div>
        ${mine.length ? Object.entries(byDay).slice(0, expanded.has(u.uid) ? 99 : 4).map(([d, ss]) => `<div class="day-row"><span class="day-label">${esc(fmtDay(d))}</span><div class="slot-row">${ss.map((s) => `<button type="button" class="slot" data-slot="${esc(s.id)}" aria-label="${esc(fmtDay(d))}, ${esc(fmtRange(s.start, s.end))}, ${s.mode === "online" ? "online" : "in person"} with ${esc(u.name)}">${esc(fmtTime(s.start))}${s.mode === "online" ? icon("video") : ""}</button>`).join("")}</div></div>`).join("") + (!expanded.has(u.uid) && Object.keys(byDay).length > 4 ? `<button type="button" class="btn btn-ghost btn-sm more-days" data-more="${esc(u.uid)}">Show ${Object.keys(byDay).length - 4} more days</button>` : "")
          : `<p class="muted no-slots">No open slots${f.date !== "any" || f.mode !== "any" ? " for these filters" : " right now"}.</p>`}</section>` };
    }).sort((a, b) => (b.mine.length > 0) - (a.mine.length > 0) || b.nowOpen - a.nowOpen);
    $("#results", main).innerHTML = `<div class="faculty-list">${rows.map((r) => r.html).join("")}</div>`;
  }

  main.addEventListener("click", (e) => {
    const more = e.target.closest("[data-more]"); if (more) { expanded.add(more.dataset.more); draw(); return; }
    const b = e.target.closest("[data-slot]"); if (!b) return;
    const slot = slots.find((s) => s.id === b.dataset.slot); if (slot) openBooking(slot, b);
  });

  function openBooking(slot, opener) {
    const p = state.profile;
    const mine = state.appts.filter(isActiveUpcoming);
    modal({
      title: "Request a consultation",
      body: `<div class="summary">${avatar(slot.facultyName, "lg")}<div><strong>${esc(slot.facultyName)}</strong><p>${esc(fmtDay(slot.date, true))} · ${esc(fmtRange(slot.start, slot.end))}</p>
        <p class="muted">${slot.mode === "online" ? icon("video") + "Online" : icon("pin") + "In person"}${slot.location ? " · " + esc(slot.location) : ""}</p></div></div>
        <div id="bk-error" class="alert error" role="alert" hidden></div>
        <form id="bk" novalidate>
          <fieldset class="field"><legend>What’s it about?</legend><div class="chip-row">${SETTINGS.topics.map((t, i) => `<label class="chip-radio"><input type="radio" name="topic" value="${esc(t)}" ${i === 0 ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}</div></fieldset>
          <div class="field"><label for="bk-notes">Anything your instructor should know? <span class="muted">(optional)</span></label><textarea id="bk-notes" rows="3" maxlength="280" placeholder="e.g. I’ll bring my Chapter 3 draft."></textarea></div>
          <p class="hint">Your request is held until ${esc(slot.facultyName)} confirms. You’ll be notified here.</p>
          <div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Not now</button><button type="submit" class="btn btn-primary" id="bk-go">Request this slot</button></div></form>`,
      setup(el, close) {
        const err = (m) => { const a = $("#bk-error", el); a.textContent = m; a.hidden = false; };
        $("#bk", el).addEventListener("submit", async (e) => {
          e.preventDefault();
          if (mine.length >= SETTINGS.maxActiveBookings) return err(`You already have ${SETTINGS.maxActiveBookings} active requests. Cancel one or wait for a consultation to finish first.`);
          if (mine.some((a) => overlaps(a, slot))) return err("You already have a consultation at that time.");
          const btn = $("#bk-go", el); btn.disabled = true; btn.textContent = "Sending…";
          try {
            await store.bookSlot(slot, p, { topic: new FormData(e.target).get("topic"), notes: $("#bk-notes", el).value.trim() });
            close(); toast("Request sent. You’ll be notified when it’s confirmed."); ctx.navigate("appointments");
          } catch (ex) {
            btn.disabled = false; btn.textContent = "Request this slot";
            if (ex.code === "slot-taken") { close(); toast(friendlyError(ex), "error"); } else err(friendlyError(ex));
          }
        });
      },
    });
  }
  return () => unsubs.forEach((u) => u());
}
