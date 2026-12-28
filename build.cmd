@echo off
rem Builds everything offline: React 19 app with Node 26, then the SPFx 1.5.1 package with Node 8.
setlocal
cd /d "%~dp0"
set "NODE26=%~dp0runtime\node26\node.exe"
set "NODE8=%~dp0runtime\node8\node.exe"
set "NODE_OPTIONS="

if not exist "%NODE26%" goto :nokit
if not exist "%NODE8%" goto :nokit

echo [1/4] Checking the React 19 app
"%NODE26%" react-app\node_modules\typescript\bin\tsc --noEmit -p react-app
if errorlevel 1 goto :failed
"%NODE26%" --test react-app\test\config.test.ts
if errorlevel 1 goto :failed

echo [2/4] Building the React 19 app
"%NODE26%" react-app\build.mjs
if errorlevel 1 goto :failed

cd spfx
set "PATH=%~dp0runtime\node8;%PATH%"
echo [3/4] Building the SPFx extension
"%NODE8%" node_modules\gulp\bin\gulp.js bundle --ship
if errorlevel 1 goto :failed
echo [4/4] Creating the package
"%NODE8%" node_modules\gulp\bin\gulp.js package-solution --ship
if errorlevel 1 goto :failed

cd ..
if not exist release mkdir release
copy /y spfx\sharepoint\solution\spse-shell.sppkg release\spse-shell.sppkg >nul
if errorlevel 1 goto :failed
echo.
echo Done: %~dp0release\spse-shell.sppkg
exit /b 0

:nokit
echo runtime\node26 or runtime\node8 is missing. Use the complete offline kit.
exit /b 1

:failed
echo.
echo BUILD FAILED. The error is above.
exit /b 1
