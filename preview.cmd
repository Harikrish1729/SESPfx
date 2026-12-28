@echo off
rem Shows the header, footer and left navigation in a browser without SharePoint.
setlocal
cd /d "%~dp0"
set "NODE_OPTIONS="
"%~dp0runtime\node26\node.exe" react-app\build.mjs --serve
