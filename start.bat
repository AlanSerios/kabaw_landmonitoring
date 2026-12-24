@echo off
setlocal
title KABAW Launcher
set "KABAW_FRONTEND=%~dp0frontend"
set "KABAW_BACKEND=%~dp0backend"

if not exist "%KABAW_BACKEND%\main.py" goto missing
if not exist "%KABAW_FRONTEND%\package.json" goto missing
where python >nul 2>&1
if errorlevel 1 goto missing_python
where npm >nul 2>&1
if errorlevel 1 goto missing_npm
python -c "import uvicorn, fastapi, ee" >nul 2>&1
if errorlevel 1 goto missing_python_packages

pushd "%KABAW_FRONTEND%"
if not exist "node_modules" (
  echo Installing web dependencies...
  call npm ci
  if errorlevel 1 goto build_failed
)
if /i "%~1"=="--rebuild" goto build_web
if not exist ".next\BUILD_ID" goto build_web
goto start_servers

:build_web
echo Building the KABAW web app...
call npm run build
if errorlevel 1 goto build_failed

:start_servers
popd
netstat -ano | findstr /r /c:":8000 .*LISTENING" >nul
if errorlevel 1 start "KABAW API" /min /D "%KABAW_BACKEND%" python -m uvicorn main:app --host 127.0.0.1 --port 8000
netstat -ano | findstr /r /c:":3000 .*LISTENING" >nul
if errorlevel 1 start "KABAW Web" /min /D "%KABAW_FRONTEND%" npm run start -- --hostname 127.0.0.1

echo Waiting for KABAW...
for /l %%i in (1,1,90) do (
  curl.exe --fail --silent --max-time 2 http://127.0.0.1:8000/openapi.json >nul 2>&1
  if not errorlevel 1 goto api_ready
  timeout /t 1 /nobreak >nul
)
echo The KABAW API did not respond on port 8000.
pause
exit /b 1

:api_ready
for /l %%i in (1,1,90) do (
  curl.exe --fail --silent --max-time 2 http://127.0.0.1:3000/ >nul 2>&1
  if not errorlevel 1 goto web_ready
  timeout /t 1 /nobreak >nul
)
echo The KABAW web app did not respond on port 3000.
pause
exit /b 1

:web_ready
start "" http://127.0.0.1:3000/
exit /b 0

:build_failed
popd
echo The web app could not be prepared.
pause
exit /b 1

:missing
echo Run this file from the KABAW repository folder.
pause
exit /b 1

:missing_python
echo Install Python and add it to PATH to launch KABAW.
pause
exit /b 1

:missing_npm
echo Install Node.js and npm to launch KABAW.
pause
exit /b 1

:missing_python_packages
echo Install the backend packages with python -m pip install -r backend\requirements.txt.
pause
exit /b 1
