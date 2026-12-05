import { esc, icon } from "./util.js";

export function toast(message, tone = "info") {
  if (!message) return;
  const host = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = `toast ${tone}`;
  el.innerHTML = `${icon(tone === "error" ? "x" : "check")}<span>${esc(message)}</span>`;
  host.append(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 250); }, tone === "error" ? 6000 : 3800);
}

// Accessible modal built on <dialog>. `setup(el, close)` wires up the body.
export function modal({ title, body, footer = "", setup, wide = false }) {
  const el = document.createElement("dialog");
  el.className = "modal" + (wide ? " wide" : "");
  el.setAttribute("aria-labelledby", "modal-title");
  el.innerHTML = `
    <div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>
      <button type="button" class="icon-btn" data-close aria-label="Close">${icon("x")}</button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-foot">${footer}</div>` : ""}`;
  document.body.append(el);
  const close = () => el.close();
  el.addEventListener("close", () => el.remove());
  el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("[data-close]")) close(); });
  el.showModal();
  setup?.(el, close);
  return { el, close };
}

// Promise<{note:string}|null>
export function confirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Keep it", tone = "primary", noteLabel = "" }) {
  return new Promise((resolve) => {
    let result = null;
    const { el } = modal({
      title,
      body: `<p>${esc(message)}</p>${noteLabel ? `<div class="field"><label for="cd-note">${esc(noteLabel)}</label><textarea id="cd-note" rows="3" maxlength="240"></textarea></div>` : ""}`,
      footer: `<button type="button" class="btn btn-ghost" data-close>${esc(cancelLabel)}</button><button type="button" class="btn btn-${tone}" data-ok>${esc(confirmLabel)}</button>`,
      setup(el, close) {
        el.querySelector("[data-ok]").addEventListener("click", () => { result = { note: el.querySelector("#cd-note")?.value.trim() || "" }; close(); });
      },
    });
    el.addEventListener("close", () => resolve(result));
  });
}
