// ─────────────────────────────────────────────────────────────
//  ConsultEase configuration
//  1. Create a Firebase project (free Spark plan) – see SETUP.md
//  2. Paste your web-app config into js/firebase-config.js (not here).
//  Leave the PASTE_… values as they are to run in DEMO MODE
//  (data is saved only in this browser, handy for trying things out).
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = (typeof window !== "undefined" && window.CONSULTEASE_FIREBASE) || { apiKey: "PASTE_API_KEY" };

export const isFirebaseConfigured =
  !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE");

export const SETTINGS = {
  allowedDomain: "dnsc.edu.ph",          // only emails ending in @dnsc.edu.ph can sign in
  minLeadMinutes: 30,                    // students can't book a slot starting sooner than this
  maxActiveBookings: 3,                  // pending + confirmed upcoming per student
  slotLengths: [15, 20, 30, 45, 60],
  topics: [
    "Capstone or thesis",
    "Grades or requirements",
    "Academic advising",
    "Project or code help",
    "Something else",
  ],
};
