@echo off
setlocal EnableExtensions
cd /d "%~dp0"

title XORJA Project Health Check

set "PASS_COUNT=0"
set "FAIL_COUNT=0"

echo ==================================================
echo   XORJA - Full Project Diagnostic Check
echo ==================================================
echo.

REM 1. Node.js
where node >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
)
where node >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Node.js          - Not found
    set /a FAIL_COUNT+=1
) else (
    for /f "delims=" %%V in ('node -v') do echo [PASS] Node.js          - %%V
    set /a PASS_COUNT+=1
)

REM 2. npm
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [FAIL] npm              - Not found
    set /a FAIL_COUNT+=1
) else (
    for /f "delims=" %%V in ('call npm.cmd -v') do echo [PASS] npm              - v%%V
    set /a PASS_COUNT+=1
)

REM 3. Git
where git >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files\Git\cmd"
    if exist "C:\Program Files (x86)\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files (x86)\Git\cmd"
    if exist "%LocalAppData%\Programs\Git\cmd\git.exe" set "PATH=%PATH%;%LocalAppData%\Programs\Git\cmd"
)
where git >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Git              - Not found
    set /a FAIL_COUNT+=1
) else (
    for /f "delims=" %%V in ('git --version') do echo [PASS] Git              - %%V
    set /a PASS_COUNT+=1
)

REM 4. GitHub remote
set "REMOTE_URL="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "REMOTE_URL=%%A"
if /i "%REMOTE_URL%"=="https://github.com/ahmedwasimprince018-hash/xorja.com.git" (
    echo [PASS] GitHub Remote    - %REMOTE_URL%
    set /a PASS_COUNT+=1
) else (
    echo [FAIL] GitHub Remote    - Expected ahmedwasimprince018-hash/xorja.com.git, found "%REMOTE_URL%"
    set /a FAIL_COUNT+=1
)

REM 5. Current branch
set "CUR_BRANCH="
for /f "delims=" %%A in ('git branch --show-current 2^>nul') do set "CUR_BRANCH=%%A"
if /i "%CUR_BRANCH%"=="main" (
    echo [PASS] Git Branch       - main
    set /a PASS_COUNT+=1
) else (
    echo [FAIL] Git Branch       - Expected main, found "%CUR_BRANCH%"
    set /a FAIL_COUNT+=1
)

REM 6. Dependencies
if exist "node_modules\@opennextjs\cloudflare" if exist "node_modules\@prisma\adapter-pg" if exist "node_modules\wrangler" (
    echo [PASS] Dependencies     - Core, OpenNext, Wrangler, and Prisma pg adapter installed
    set /a PASS_COUNT+=1
) else (
    echo [FAIL] Dependencies     - Missing required packages in node_modules
    set /a FAIL_COUNT+=1
)

REM 7. Prisma Client & Schema
if exist "node_modules\.prisma\client\index.js" (
    call npx.cmd prisma validate --schema prisma/schema.prisma >nul 2>&1
    if errorlevel 1 (
        echo [FAIL] Prisma Client    - prisma/schema.prisma validation failed
        set /a FAIL_COUNT+=1
    ) else (
        echo [PASS] Prisma Client    - Client generated and schema valid
        set /a PASS_COUNT+=1
    )
) else (
    echo [FAIL] Prisma Client    - Generated client not found (run npx prisma generate)
    set /a FAIL_COUNT+=1
)

REM 8. Database configuration (never prints secret values)
if exist "prisma\schema.postgresql.prisma" (
    powershell -NoProfile -Command "if ((Test-Path '.env') -and ((Get-Content '.env' -Raw) -match 'DATABASE_URL=')) { exit 0 } else { exit 1 }"
    if errorlevel 1 (
        echo [FAIL] Database Config  - DATABASE_URL missing in .env
        set /a FAIL_COUNT+=1
    ) else (
        if exist "prisma\dev.db" (
            echo [PASS] Database Config  - .env DATABASE_URL set, local dev.db and PostgreSQL schema present
        ) else (
            echo [PASS] Database Config  - .env DATABASE_URL set and PostgreSQL schema present
        )
        set /a PASS_COUNT+=1
    )
) else (
    echo [FAIL] Database Config  - prisma/schema.postgresql.prisma missing
    set /a FAIL_COUNT+=1
)

REM 9. TypeScript
call npm.cmd run typecheck >nul 2>&1
if errorlevel 1 (
    echo [FAIL] TypeScript       - Type errors detected (run npm run typecheck)
    set /a FAIL_COUNT+=1
) else (
    echo [PASS] TypeScript       - 0 errors
    set /a PASS_COUNT+=1
)

REM 10. Next.js build
call npm.cmd run build >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Next.js Build    - Production build failed (run npm run build)
    set /a FAIL_COUNT+=1
) else (
    echo [PASS] Next.js Build    - Production build passed
    set /a PASS_COUNT+=1
)

REM 11. Wrangler & Worker config
call npx.cmd wrangler --version >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Wrangler         - Wrangler CLI failed
    set /a FAIL_COUNT+=1
) else (
    powershell -NoProfile -Command "$w = Get-Content 'wrangler.jsonc' -Raw | ConvertFrom-Json; if ($w.name -eq 'xorja-com' -and ($w.services | Where-Object { $_.binding -eq 'WORKER_SELF_REFERENCE' -and $_.service -eq 'xorja-com' })) { exit 0 } else { exit 1 }" >nul 2>&1
    if errorlevel 1 (
        echo [FAIL] Wrangler         - wrangler.jsonc Worker name / WORKER_SELF_REFERENCE mismatch
        set /a FAIL_COUNT+=1
    ) else (
        echo [PASS] Wrangler         - CLI ready and wrangler.jsonc bound to xorja-com
        set /a PASS_COUNT+=1
    )
)

REM 12. OpenNext configuration
if exist "open-next.config.ts" if exist "node_modules\@opennextjs\cloudflare\package.json" (
    powershell -NoProfile -Command "$c = Get-Content 'open-next.config.ts' -Raw; if ($c -match 'defineCloudflareConfig') { exit 0 } else { exit 1 }" >nul 2>&1
    if errorlevel 1 (
        echo [FAIL] OpenNext Config  - open-next.config.ts invalid
        set /a FAIL_COUNT+=1
    ) else (
        echo [PASS] OpenNext Config  - open-next.config.ts valid
        set /a PASS_COUNT+=1
    )
) else (
    echo [FAIL] OpenNext Config  - open-next.config.ts or @opennextjs/cloudflare missing
    set /a FAIL_COUNT+=1
)

echo.
echo ==================================================
echo   SUMMARY: %PASS_COUNT% PASSED / %FAIL_COUNT% FAILED
echo ==================================================
echo.

if %FAIL_COUNT% GTR 0 (
    pause
    exit /b 1
)

pause
exit /b 0
