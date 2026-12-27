#!/bin/sh
# Reconstruit ../app.js (et le modele si un .glb est donne en argument)
cd "$(dirname "$0")"
[ -n "$1" ] && node alleger.mjs "$1" /tmp/leger.glb && node -e "const f=require('fs');f.writeFileSync('../assets/personnage.js','window.PERSONNAGE=\"'+f.readFileSync('/tmp/leger.glb').toString('base64')+'\"')"
npx esbuild app.js --bundle --minify --format=iife --target=es2020,safari15,chrome87,firefox90 --outfile=../app.js
