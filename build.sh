#!/bin/sh
# Rebuild js/app.bundle.js after editing files in js/ (needs Node.js)
npx esbuild js/app.js --bundle --format=iife --target=es2020 --outfile=js/app.bundle.js
