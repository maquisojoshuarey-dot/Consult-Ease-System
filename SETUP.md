# ConsultEase – setup guide

Plain HTML, CSS and JavaScript front-end. Backend: Firebase Authentication + Cloud Firestore (free Spark plan, no credit card).

## Try it now (demo mode)
**Just double-click `index.html`** (it opens in your browser; do NOT run it with `python index.html`).
With no Firebase keys, ConsultEase runs in **demo mode** (data saved in the browser). Demo logins use password `Demo1234`: `student@dnsc.edu.ph`, `prof.villanueva@dnsc.edu.ph`, `admin@dnsc.edu.ph`.

Firebase sign-in (especially Google) needs the page served over http. On Windows, double-click `START-ConsultEase.bat` (needs Python), which opens http://localhost:8000. Or host it (step 8 below).
If you edit files in `js/`, run `build.sh` (needs Node.js) to regenerate `js/app.bundle.js`, which is the file `index.html` loads.

## Go live with Firebase
1. **Create a project** at https://console.firebase.google.com (Spark plan).
2. **Add a web app** (</> icon) and copy its config into `js/firebase-config.js` (just a text edit, no rebuild needed).
3. **Authentication → Sign-in method:** enable **Google** and **Email/Password**.
   Authentication → Settings → **Authorized domains:** add the domain you will host on (localhost is there by default).
4. **Firestore Database → Create database** (production mode, any nearby region such as `asia-southeast1`).
5. **Firestore → Rules:** paste the contents of `firestore.rules` and **Publish**.
6. **Create the first admin** (one time, in the Firestore console):
   - Collection `roster`, Document ID = the admin's email in lowercase, e.g. `ic.admin@dnsc.edu.ph`
   - Fields: `email` (string, same email), `name` (string), `role` = `admin` (string), `department` (string)
   - That person signs in with that email and automatically becomes admin.
7. **Add faculty:** admin signs in → **Accounts** → *Register a faculty member*. Faculty then sign in with their DNSC email.
8. **Host it** (any static host): `firebase deploy` (Firebase Hosting), GitHub Pages, or Netlify. Add the final domain to Authorized domains (step 3).

## How the security works
- Client checks the email ends in `@dnsc.edu.ph`, **and** Firestore rules enforce it (`email_verified` + domain regex) for every read and write.
- Google sign-in is limited with `hd=dnsc.edu.ph`; email/password sign-ups must verify their email before any data is accessible.
- Role comes from the `users` document, which a user can only create with the role the admin pre-registered in `roster` (otherwise `student`). Users cannot edit `role`, `email` or `active`.
- Students can only change a slot from open→booked for themselves (or release their own booking); only the owning faculty can edit/delete slots.

## Known limits of the free plan (by design)
- Reminders are created when the app is open (no Cloud Functions on Spark). Browser alerts are optional.
- Non-DNSC Google users can still create a bare Firebase Auth record (visible in the console) but are signed out immediately and can't read or write any data. Blocking this fully needs Cloud Functions (paid plan).
- Student BSIT program can't be verified from an email address; admins can disable any student account.
- Notification and booking-limit checks (max 3 active requests) run in the browser.

## Files
`index.html` · `css/styles.css` · `js/firebase-config.js` (your keys) · `js/config.js` (settings) · `js/app.js` (shell, router, notifications) · `js/store-firebase.js` / `js/store-demo.js` (data layer) · `js/views-*.js` (screens) · `firestore.rules` · `firebase.json`

## Put it on GitHub and host it (GitHub Pages)
1. Create a public repository on github.com (for example `consultease`).
2. Upload the **contents** of the `consultease` folder (so `index.html` sits at the top of the repo): Add file → Upload files → drag everything → Commit.
3. Settings → Pages → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)` → Save. After 1–2 minutes the site is at `https://YOUR-USERNAME.github.io/consultease/`.
4. Firebase console → Authentication → Settings → Authorized domains → Add `YOUR-USERNAME.github.io` (domain only).
5. Edit `js/firebase-config.js` on GitHub (pencil icon) with your Firebase keys and commit. Wait a minute and refresh.
