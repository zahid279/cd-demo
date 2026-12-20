@echo off
title ProofCraft Server
cd /d "%~dp0"
echo Starting ProofCraft on http://127.0.0.1:3000/index.html ...
start "" http://127.0.0.1:3000/index.html
node server.mjs
pause
