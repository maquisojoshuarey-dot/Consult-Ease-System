import { $, $$, esc, icon, todayStr, addDays, addMinutes, minutesOf, toDate, fmtDay, fmtTime, fmtRange, slotId, overlaps, friendlyError } from "./util.js";
import { SETTINGS } from "./config.js";
import { confirmDialog } from "./ui.js";
import { empty } from "./views-shared.js";

const DOW = [["1", "Mon"], ["2", "Tue"], ["3", "Wed"], ["4", "Thu"], ["5", "Fri"], ["6", "Sat"]];

export function availabilityView(ctx) {
  const { main, store, state, toast, subscribe } = ctx;
  const me = state.profile;
  let mine = [], repeat = false;

  main.innerHTML = `<div class="wrap page"><div class="page-head"><div><h1>My availability</h1><p class="muted">Publish the times students can book. They’ll see open slots right away.</p></div></div>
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

  const val = (id) => $("#" + id, main).value;
  function build() {
    const start = val("a-start"), end = val("a-end"), len = Number(val("a-len"));
    const times = [];
    if (start && end && minutesOf(end) > minutesOf(start)) for (let t = start; minutesOf(t) + len <= minutesOf(end); t = addMinutes(t, len)) times.push(t);
    let dates = [];
    if (!repeat) { if (val("a-date")) dates = [val("a-date")]; }
    else {
      const dows = $$("[name=dow]:checked", main).map((c) => Number(c.value)), from = val("a-from") || todayStr(), weeks = Number(val("a-weeks"));
      for (let i = 0; i < weeks * 7; i++) { const d = addDays(from, i); if (dows.includes(toDate(d).getDay())) dates.push(d); }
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
    $("#a-loc-l", main).textContent = val("a-mode") === "online" ? "Meeting link or instructions" : "Room";
    $("#a-loc", main).placeholder = val("a-mode") === "online" ? "e.g. Google Meet link (shared after you confirm)" : "e.g. IC Faculty Room 2";
    const { slots, times, dates } = build(), el = $("#preview", main);
    if (minutesOf(val("a-end") || "00:00") <= minutesOf(val("a-start") || "00:00")) el.innerHTML = `<span class="bad">The end time must be after the start time.</span>`;
    else if (!times.length) el.innerHTML = `<span class="bad">That window is shorter than one slot.</span>`;
    else if (!dates.length || !slots.length) el.innerHTML = `<span class="bad">No future dates selected.</span>`;
    else el.innerHTML = `${icon("spark")}<span>This adds <strong>${slots.length} slot${slots.length > 1 ? "s" : ""}</strong> across ${dates.length} day${dates.length > 1 ? "s" : ""}: ${esc(times.slice(0, 4).map(fmtTime).join(", "))}${times.length > 4 ? ", …" : ""}</span>`;
  }
  $("#af", main).addEventListener("input", preview); $("#af", main).addEventListener("change", preview);
  $$(".seg-btn", main).forEach((b) => b.addEventListener("click", () => {
    repeat = b.dataset.r === "1";
    $$(".seg-btn", main).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    $("#one", main).hidden = repeat; $("#rep", main).hidden = !repeat; preview();
  }));

  $("#af", main).addEventListener("submit", async (e) => {
    e.preventDefault();
    const { slots } = build();
    if (!slots.length) { preview(); toast("Check the times and dates, then try again.", "error"); return; }
    const fresh = slots.filter((s) => !mine.some((m) => overlaps(m, s)));
    const skipped = slots.length - fresh.length;
    if (!fresh.length) { toast("Those times overlap slots you already published.", "error"); return; }
    const btn = $("#a-go", main); btn.disabled = true;
    try { await store.createSlots(fresh); toast(`Published ${fresh.length} slot${fresh.length > 1 ? "s" : ""}${skipped ? `. Skipped ${skipped} that overlap existing ones` : ""}.`); }
    catch (err) { toast(friendlyError(err), "error"); }
    btn.disabled = false;
  });

  function drawSlots() {
    const now = new Date();
    const up = mine.filter((s) => toDate(s.date, s.end) > now).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    if (!up.length) { $("#slots", main).innerHTML = `<div class="panel">${empty("No slots published", "Add your consultation hours and students can start booking.")}</div>`; return; }
    const byDay = {}; up.forEach((s) => (byDay[s.date] ||= []).push(s));
    $("#slots", main).innerHTML = Object.entries(byDay).map(([d, ss]) => `<div class="panel day-block"><h3>${esc(fmtDay(d, true))}</h3><ul class="slot-list">${ss.map((s) => {
      const a = s.appointmentId && state.appts.find((x) => x.id === s.appointmentId);
      const badge = s.status === "booked" ? (a?.status === "confirmed" ? `<span class="badge ok">Confirmed</span>` : `<span class="badge warn">Request pending</span>`) : s.status === "closed" ? `<span class="badge muted">Closed</span>` : `<span class="badge ok-soft">Open</span>`;
      return `<li><span class="slot-time">${esc(fmtRange(s.start, s.end))}</span><span class="slot-info">${s.mode === "online" ? icon("video") + "Online" : icon("pin") + esc(s.location || "In person")}${a ? ` · ${esc(a.studentName)}` : ""}</span>${badge}
        <span class="slot-actions">${s.status === "open" ? `<button class="btn btn-ghost btn-sm" data-close-slot="${esc(s.id)}">Close</button>` : s.status === "closed" ? `<button class="btn btn-ghost btn-sm" data-open-slot="${esc(s.id)}">Reopen</button>` : `<a class="btn btn-ghost btn-sm" href="#/appointments">View</a>`}
        ${s.status !== "booked" ? `<button class="btn btn-ghost btn-sm danger" data-del="${esc(s.id)}" aria-label="Delete slot ${esc(fmtTime(s.start))} on ${esc(fmtDay(s.date))}">${icon("trash")}</button>` : ""}</span></li>`;
    }).join("")}</ul></div>`).join("");
  }
  $("#slots", main).addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    try {
      if (b.dataset.closeSlot) { await store.setSlotStatus(b.dataset.closeSlot, "closed"); toast("Slot closed. Students can’t book it."); }
      else if (b.dataset.openSlot) { await store.setSlotStatus(b.dataset.openSlot, "open"); toast("Slot reopened."); }
      else if (b.dataset.del) { const ok = await confirmDialog({ title: "Delete this slot?", message: "Students will no longer see it.", confirmLabel: "Delete slot", cancelLabel: "Keep", tone: "danger" }); if (ok) { await store.deleteSlot(b.dataset.del); toast("Slot deleted."); } }
    } catch (err) { toast(friendlyError(err), "error"); }
  });

  preview();
  const unsubs = [store.watchOwnSlots(me.uid, (l) => { mine = l; drawSlots(); }), subscribe(drawSlots)];
  return () => unsubs.forEach((u) => u());
}
