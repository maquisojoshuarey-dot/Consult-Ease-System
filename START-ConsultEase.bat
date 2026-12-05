@echo off
REM Optional: starts a tiny local web server (needed only for Firebase Google sign-in).
cd /d "%~dp0"
start "" http://localhost:8000/index.html
python -m http.server 8000 || py -m http.server 8000
