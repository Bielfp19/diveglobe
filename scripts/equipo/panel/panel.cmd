@echo off
rem Abre el panel de los agentes en el navegador. Deja esta ventana abierta (minimizada) mientras lo uses.
title Panel de DiveGlobe
cd /d "%~dp0..\..\.."
start "" http://127.0.0.1:4170
node scripts\equipo\panel\server.mjs
