import { $, $$, esc, icon, isDnscEmail, friendlyError } from "./util.js";
import { SETTINGS } from "./config.js";
import { toast } from "./ui.js";

// ── Landing page ────────────────────────────────────────────────
const BOARD = [
  ["Mon", ["9:00", "9:30", "10:00"], [1]],
  ["Tue", ["1:30", "2:00", "2:30"], []],
  ["Wed", ["9:00", "10:30", "11:00"], [0]],
  ["Thu", ["1:30", "2:00", "2:30"], [2]],
  ["Fri", ["9:30", "10:00", "10:30"], []],
];

export function landingView({ main }) {
  main.innerHTML = `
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
            ${times.map((t, i) => taken.includes(i)
              ? `<span class="pill taken" aria-label="${d} ${t} taken">${t}</span>`
              : `<button type="button" class="pill open" aria-pressed="false" data-day="${d}" data-time="${t}">${t}</button>`).join("")}</div>`).join("")}</div>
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
        <button role="tab" id="tab-s" aria-selected="true" aria-controls="steps-s" class="tab">I’m a student</button>
        <button role="tab" id="tab-f" aria-selected="false" aria-controls="steps-f" class="tab" tabindex="-1">I’m faculty</button>
      </div>
      <ol class="steps" id="steps-s" role="tabpanel" aria-labelledby="tab-s">
        <li><h3>Sign in with your DNSC email</h3><p>Use your @${esc(SETTINGS.allowedDomain)} address with Google, or create a password. Tell us your year and section once.</p></li>
        <li><h3>Choose a faculty member and a slot</h3><p>See who is free this week, filter by day or by online/in-person, and request the time that works. Add a topic so your instructor can prepare.</p></li>
        <li><h3>Get the answer in the app</h3><p>You’re notified when your request is confirmed or declined, and reminded before the consultation. Cancel anytime and the slot opens up for others.</p></li>
      </ol>
      <ol class="steps" id="steps-f" role="tabpanel" aria-labelledby="tab-f" hidden>
        <li><h3>Sign in with the email the admin registered</h3><p>Faculty access is assigned by the Institute of Computing admin, so no one can sign up as faculty on their own.</p></li>
        <li><h3>Publish your consultation hours</h3><p>Add a single date, or repeat a weekly schedule for several weeks. Choose slot length, room or meeting link, and online or in-person.</p></li>
        <li><h3>Confirm or decline requests</h3><p>Requests land on your home screen with the student’s topic. One tap confirms and notifies them. Students can add confirmed visits to their calendar.</p></li>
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
          ["search", "Booking without guesswork", "Open slots only, with an “available now” marker for faculty who are in a consultation window."],
          ["list", "Appointment management", "Confirm, decline, or cancel with an optional note. Status is always visible to both sides."],
          ["bell", "Notifications and reminders", "Instant updates for every booking change, plus reminders a day and an hour before."],
          ["calendar", "Consultation history", "Review past and upcoming consultations, and export confirmed ones to your calendar."],
        ].map(([i, t, d]) => `<li>${icon(i)}<div><h3>${t}</h3><p>${d}</p></div></li>`).join("")}
      </ul>
    </div>
  </section>

  <section class="section" id="rules">
    <div class="wrap rules">
      <div><h2 class="section-title">Who can join</h2></div>
      <div class="rules-body">
        <p><strong>BSIT students and Institute of Computing faculty only.</strong> An account needs a verified email ending in @${esc(SETTINGS.allowedDomain)}. Anything else is rejected at sign-in and again by the database.</p>
        <p><strong>Faculty accounts come from the admin.</strong> The admin registers a faculty email. When that person signs in, they become faculty. Everyone else starts as a student and can’t change their own role.</p>
      </div>
    </div>
  </section>

  <section class="section alt" id="faq">
    <div class="wrap faq-wrap">
      <h2 class="section-title">Questions</h2>
      <div class="faq">
        ${[
          ["I’m faculty. Why can’t I sign up as faculty?", "Faculty access is assigned by the admin so students can’t grant it to themselves. Ask the admin to register your DNSC email, then sign in."],
          ["Do I need a Gmail account?", `You need a DNSC address ending in @${SETTINGS.allowedDomain}. If your school email is a Google account, “Continue with Google” is the fastest way in. Otherwise create a password and verify your email.`],
          ["Can I cancel a booking?", "Yes. Cancel from your Appointments page. Your faculty member is notified and the slot opens again."],
          ["What happens after I request a slot?", "The slot is held for you while the faculty member reviews it. You’ll see “Waiting for approval” until they confirm or decline."],
          ["Does it cost anything?", "No. ConsultEase runs on free tiers of Firebase services."],
        ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}
      </div>
    </div>
  </section>

  <section class="section cta-band"><div class="wrap cta-inner"><div><h2>Ready to book your next consultation?</h2><p>It takes about a minute to get started.</p></div><a class="btn btn-light btn-lg" href="#/auth">Get started</a></div></section>`;

  // Interactive sample board
  const msg = $("#board-msg", main);
  $$(".pill.open", main).forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") === "true";
    $$(".pill.open[aria-pressed=true]", main).forEach((o) => { o.setAttribute("aria-pressed", "false"); o.classList.remove("req"); });
    if (!on) { b.setAttribute("aria-pressed", "true"); b.classList.add("req"); msg.textContent = `Requested ${b.dataset.day} at ${b.dataset.time}. Your instructor gets a notification and replies in the app.`; }
    else msg.textContent = "Request withdrawn. The slot is open again.";
  }));

  // Role tabs
  const tabs = $$("[role=tab]", main);
  const pick = (t) => tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $("#" + x.getAttribute("aria-controls"), main).hidden = !on; });
  tabs.forEach((t) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = tabs[(tabs.indexOf(t) + 1) % tabs.length]; pick(n); n.focus(); } });
  });
}

// ── Sign in / create account ────────────────────────────────────
export function authView({ main, store, params, notice }) {
  let mode = params.get("mode") === "signup" ? "signup" : "signin";
  const demo = store.mode === "demo";
  let demoAccounts = [], pw = "";
  if (demo) import("./store-demo.js").then((m) => { demoAccounts = m.DEMO_ACCOUNTS; pw = m.DEMO_PASSWORD; draw(); });

  main.innerHTML = `<div class="auth"><aside class="auth-side"><div><h2>Consultations, scheduled.</h2>
      <p>Book time with Institute of Computing faculty, or publish your consultation hours, in a few taps.</p></div>
      <p class="fine">${icon("shield")}Access is limited to @${esc(SETTINGS.allowedDomain)} accounts.</p></aside>
    <div class="auth-card" id="auth-card"></div></div>`;
  const card = $("#auth-card", main);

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

  function showError(m) { const el = $("#auth-error", card); if (!m) { el.hidden = true; return; } el.textContent = m; el.hidden = false; }

  function wire(su) {
    const email = $("#a-email", card), msg = $("#a-email-msg", card), form = $("#auth-form", card), submit = $("#submit", card);
    const checkEmail = (final) => {
      const v = email.value.trim(), ok = isDnscEmail(v);
      const bad = v && !ok && (final || v.includes("@"));
      email.setAttribute("aria-invalid", bad ? "true" : "false");
      msg.classList.toggle("bad", !!bad);
      msg.textContent = bad ? `That isn’t a DNSC address. Use one ending in @${SETTINGS.allowedDomain}.` : `Must end in @${SETTINGS.allowedDomain}`;
      return ok;
    };
    email.addEventListener("input", () => checkEmail(false)); email.addEventListener("blur", () => checkEmail(true));
    $("#sw", card).addEventListener("click", (e) => { e.preventDefault(); mode = su ? "signin" : "signup"; history.replaceState(null, "", mode === "signup" ? "#/auth?mode=signup" : "#/auth"); notice = ""; draw(); $("h1", card).tabIndex = -1; $("h1", card).focus(); });
    $("#pw-toggle", card).addEventListener("click", (e) => { const p = $("#a-pw", card), show = p.type === "password"; p.type = show ? "text" : "password"; e.currentTarget.setAttribute("aria-pressed", show); e.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password"); });
    $$("[data-demo]", card).forEach((b) => b.addEventListener("click", () => { email.value = b.dataset.demo; $("#a-pw", card).value = pw; checkEmail(true); }));

    $("#google", card)?.addEventListener("click", async () => {
      showError("");
      try { await store.signInGoogle(); } catch (e) { showError(friendlyError(e)); }
    });
    $("#forgot", card)?.addEventListener("click", async () => {
      if (!checkEmail(true) || !email.value) { showError("Enter your DNSC email first, then choose Forgot password."); email.focus(); return; }
      try { await store.resetPassword(email.value); showError(""); toast("If that account exists, a reset link is on its way."); } catch (e) { showError(friendlyError(e)); }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault(); showError("");
      const name = $("#a-name", card)?.value.trim(), pwv = $("#a-pw", card).value;
      if (su && !name) { showError("Enter your full name."); $("#a-name", card).focus(); return; }
      if (!checkEmail(true) || !email.value) { showError(`Use your DNSC email ending in @${SETTINGS.allowedDomain}.`); email.focus(); return; }
      if (pwv.length < 8) { showError("Use a password with at least 8 characters."); $("#a-pw", card).focus(); return; }
      submit.disabled = true; submit.textContent = su ? "Creating account…" : "Signing in…";
      try { su ? await store.signUpEmail(name, email.value, pwv) : await store.signInEmail(email.value, pwv); }
      catch (err) { showError(friendlyError(err)); submit.disabled = false; submit.textContent = su ? "Create account" : "Sign in"; }
    });
  }
  draw();
}

// ── Email verification & disabled ───────────────────────────────
export function verifyView({ main, store, state }) {
  main.innerHTML = `<div class="auth-single"><div class="auth-card">
    <h1>Check your inbox</h1>
    <p>We sent a verification link to <strong>${esc(state.authUser.email)}</strong>. Open it, then come back here.</p>
    <div id="v-msg" class="alert" hidden role="status"></div>
    <div class="stack"><button class="btn btn-primary btn-block" id="v-check">I’ve verified my email</button>
    <button class="btn btn-ghost btn-block" id="v-resend">Send the link again</button>
    <button class="link-btn" id="v-out">Use a different account</button></div></div></div>`;
  const say = (m, tone = "") => { const el = $("#v-msg", main); el.hidden = false; el.className = `alert ${tone}`; el.textContent = m; };
  $("#v-check", main).onclick = async () => {
    try { const u = await store.refreshAuth(); if (u?.emailVerified) location.reload(); else say("Not verified yet. Open the link in the email, then try again.", "error"); } catch (e) { say(friendlyError(e), "error"); }
  };
  $("#v-resend", main).onclick = async () => { try { await store.resendVerification(); say("Sent. It can take a minute, and check your spam folder."); } catch (e) { say(friendlyError(e), "error"); } };
  $("#v-out", main).onclick = () => store.signOut();
}

export function disabledView({ main, store }) {
  main.innerHTML = `<div class="auth-single"><div class="auth-card"><h1>This account is disabled</h1><p>Contact the Institute of Computing office if you think this is a mistake.</p><button class="btn btn-primary" id="d-out">Sign out</button></div></div>`;
  $("#d-out", main).onclick = () => store.signOut();
}
