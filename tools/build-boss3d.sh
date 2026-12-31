#!/bin/sh
# Rebuild vendor/boss3d.js. Needs: npm i --no-save three@0.170 esbuild
npx esbuild tools/boss3d-src.mjs --bundle --minify --format=iife --target=es2020 --outfile=vendor/boss3d.js
