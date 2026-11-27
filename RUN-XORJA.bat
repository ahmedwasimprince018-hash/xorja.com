@echo off
setlocal EnableExtensions
cd /d "%~dp0"

title XORJA Local Development Server

echo ==================================================
echo   XORJA E-Commerce - Local Development Server
echo   URL: http://localhost:3000
echo ==================================================
echo.

REM 1. Ensure Node.js and npm are available
where node >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found on this PC.
    echo Please install Node.js 20+ from https://nodejs.org/
    goto :fail
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found on this PC.
    goto :fail
)

for /f "delims=" %%V in ('node -v') do set "NODE_VER=%%V"
echo [1/5] Node.js detected: %NODE_VER%

REM 2. Check and install dependencies only if needed
set "NEED_INSTALL=0"
if not exist "node_modules" set "NEED_INSTALL=1"
if not exist "node_modules\@prisma\client" set "NEED_INSTALL=1"
if not exist "node_modules\@opennextjs\cloudflare" set "NEED_INSTALL=1"
if not exist "node_modules\@prisma\adapter-pg" set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="0" goto :check_env

echo [2/5] Installing missing npm dependencies...
call npm.cmd install
if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and try again.
    goto :fail
)
goto :check_prisma

:check_env
echo [2/5] Dependencies verified.

:check_prisma
if not exist ".env" (
    if exist ".env.example" (
        echo [INFO] .env not found. Creating local .env from .env.example...
        copy /Y ".env.example" ".env" >nul
        powershell -NoProfile -Command "$c = Get-Content '.env' -Raw; $c = $c -replace 'https://xorja.com', 'http://localhost:3000'; Set-Content '.env' $c -NoNewline"
    ) else (
        echo [ERROR] Missing .env and .env.example files.
        goto :fail
    )
)

echo [3/5] Validating Prisma schema and generating Prisma Client...
call npx.cmd prisma validate --schema prisma/schema.prisma
if errorlevel 1 (
    echo [ERROR] Prisma schema validation failed.
    goto :fail
)

call npx.cmd prisma generate --schema prisma/schema.prisma
if errorlevel 1 (
    echo [ERROR] Prisma Client generation failed. Close any running Node/dev windows and try again.
    goto :fail
)

REM 4. Safe database preparation (NEVER delete or overwrite an existing dev.db)
if exist "prisma\dev.db" (
    echo [4/5] Existing local database preserved: prisma\dev.db
    goto :start_server
)

echo [4/5] No local database found. Initializing SQLite database and seeding sample catalog...
call npx.cmd prisma db push --schema prisma/schema.prisma
if errorlevel 1 (
    echo [ERROR] Failed to initialize prisma\dev.db.
    goto :fail
)

call npx.cmd tsx prisma/seed.ts
if errorlevel 1 (
    echo [ERROR] Failed to seed initial XORJA data.
    goto :fail
)

:start_server
echo.
echo [5/5] Starting XORJA Next.js development server...
echo       Storefront: http://localhost:3000
echo       Admin:      http://localhost:3000/admin
echo       Press Ctrl+C to stop the server.
echo ==================================================
echo.

call npx.cmd next dev
if errorlevel 1 (
    echo.
    echo [ERROR] Development server exited with an error.
    goto :fail
)

echo.
pause
exit /b 0

:fail
echo.
echo [FAILED] Could not start XORJA local server.
echo.
pause
exit /b 1
