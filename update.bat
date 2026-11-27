@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if errorlevel 1 goto :fail

title XORJA Safe GitHub Update

set "CHECK_ONLY=0"
if /I "%~1"=="--check" set "CHECK_ONLY=1"

echo ==================================================
echo   XORJA - Validate, Commit, and Push to main
echo ==================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Git was not found. Install Git and retry.
    goto :fail
)
where node >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Node.js was not found. Install Node.js and retry.
    goto :fail
)
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [FAIL] npm was not found. Repair the Node.js installation and retry.
    goto :fail
)
where npx.cmd >nul 2>&1
if errorlevel 1 (
    echo [FAIL] npx was not found. Repair the Node.js installation and retry.
    goto :fail
)
if not exist "package.json" (
    echo [FAIL] package.json was not found in the project root.
    goto :fail
)
if not exist "package-lock.json" (
    echo [FAIL] package-lock.json is missing; refusing a non-reproducible update.
    goto :fail
)

git rev-parse --show-toplevel >nul 2>&1
if errorlevel 1 (
    echo [FAIL] This folder is not inside the expected Git repository.
    goto :fail
)

powershell.exe -NoProfile -Command "$u = git config --get remote.origin.url; if ($u -match '^(https://github\.com/ahmedwasimprince018-hash/xorja\.com(\.git)?|git@github\.com:ahmedwasimprince018-hash/xorja\.com(\.git)?)$') { exit 0 } else { exit 1 }"
if errorlevel 1 (
    echo [FAIL] Git origin is not the approved XORJA GitHub repository.
    goto :fail
)

for /f "delims=" %%B in ('git branch --show-current 2^>nul') do set "CURRENT_BRANCH=%%B"
if /I not "%CURRENT_BRANCH%"=="main" (
    echo [FAIL] Current branch must be main. Found: %CURRENT_BRANCH%
    goto :fail
)

git diff --cached --quiet
if errorlevel 1 (
    echo [FAIL] The Git index already contains staged changes. Review or commit them separately first.
    goto :fail
)

echo [INFO] Current Git status:
git status --short --branch
echo.

if "%CHECK_ONLY%"=="1" goto :validate_only

echo [INFO] Checking GitHub main before preparing a push...
git fetch origin main
if errorlevel 1 (
    echo [FAIL] Could not fetch origin/main. No commit or push was attempted.
    goto :fail
)
git merge-base --is-ancestor origin/main HEAD
if errorlevel 1 (
    echo [FAIL] Local main is behind or has diverged from origin/main. Sync and review manually; no force push will be used.
    goto :fail
)

:validate_only
echo [1/6] Validating local SQLite Prisma schema...
set "DATABASE_URL=file:./dev.db"
call npx.cmd prisma validate --schema prisma/schema.prisma
if errorlevel 1 goto :fail

echo [2/6] Generating local SQLite Prisma Client...
call npx.cmd prisma generate --schema prisma/schema.prisma
if errorlevel 1 goto :fail

echo [3/6] Validating PostgreSQL Prisma schema with non-production placeholder URLs...
set "DATABASE_URL=postgresql://localhost:5432/xorja"
set "DATABASE_URL_UNPOOLED=postgresql://localhost:5432/xorja"
call npx.cmd prisma validate --schema prisma/schema.postgresql.prisma
if errorlevel 1 goto :fail

echo [4/6] Generating the separate PostgreSQL Prisma Client...
call npx.cmd prisma generate --schema prisma/schema.postgresql.prisma
if errorlevel 1 goto :fail
set "DATABASE_URL="
set "DATABASE_URL_UNPOOLED="

echo [5/6] Running TypeScript validation...
call npm.cmd run typecheck
if errorlevel 1 goto :fail

echo [6/6] Running lint and whitespace validation...
call npm.cmd run lint
if errorlevel 1 goto :fail
git diff --check
if errorlevel 1 goto :fail

if "%CHECK_ONLY%"=="1" (
    echo.
    echo [PASS] Local checks completed. Check mode did not stage, commit, or push files.
    goto :success
)

echo.
echo [INFO] Checking tracked files for secrets, env files, databases, and private keys...
powershell.exe -NoProfile -Command "$f = @(git ls-files); $bad = $f | Where-Object { (($_ -match '(^|/)\.env($|\.)') -and ($_ -notmatch '(^|/)\.env\.example$')) -or ($_ -match '(^|/)(\.dev\.vars.*|.*\.(db|db-journal|sqlite|sqlite3|pem|key|p12|pfx|bak|backup|dump))$') -or ($_ -match '(^|/)(credentials|secrets)(/|$|[._-])') }; if ($bad) { exit 1 }"
if errorlevel 1 (
    echo [FAIL] A sensitive file is already tracked. Nothing will be committed; review Git tracking safely.
    goto :fail
)

echo [INFO] Staging eligible project changes...
git add -A
if errorlevel 1 (
    echo [FAIL] Git could not stage the changes.
    goto :fail
)
git restore --staged -- tsconfig.tsbuildinfo >nul 2>&1

echo [INFO] Checking staged paths and content for sensitive data...
powershell.exe -NoProfile -Command "$p = @(git diff --cached --name-only); $badPath = $p | Where-Object { (($_ -match '(^|/)\.env($|\.)') -and ($_ -notmatch '(^|/)\.env\.example$')) -or ($_ -match '(^|/)(\.dev\.vars.*|.*\.(db|db-journal|sqlite|sqlite3|pem|key|p12|pfx|bak|backup|dump))$') -or ($_ -match '(^|/)(credentials|secrets)(/|$|[._-])') -or ($_ -match '(^|/)(node_modules|\.next|\.open-next|\.wrangler)/') -or ($_ -match '(^|/)tsconfig\.tsbuildinfo$') -or ($_ -match '(^|/)ADMIN_ACCESS\.local\.md$') -or ($_ -match '^((\.agents|\.codex)(/|$)|neon\.ts$|skills-lock\.json$|\{const$)') }; $d = git diff --cached --no-ext-diff --unified=0; $badText = $d -match '(?i)(postgres(?:ql)?://[^:/@\s]+:[^@\s]+@|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk_(?:live|test)_|rk_(?:live|test)_|whsec_)[A-Za-z0-9_-]{12,}|AKIA[0-9A-Z]{16}|(?:CLOUDFLARE_API_TOKEN|NEON_API_KEY|CLOUDINARY_API_SECRET|SSLCOMMERZ_STORE_PASSWORD|BKASH_APP_SECRET|NAGAD_PRIVATE_KEY|SMTP_PASS)\s*[:=]\s*[A-Za-z0-9_./+=-]{20,})'; if ($badPath -or $badText) { exit 1 }"
if errorlevel 1 (
    echo [FAIL] A staged path or value looks sensitive. Nothing will be committed; review the staged diff.
    goto :fail
)

git diff --cached --check
if errorlevel 1 (
    echo [FAIL] git diff --cached --check found whitespace errors.
    goto :fail
)

git diff --cached --name-only
git diff --cached --stat
echo.
set "COMMIT_MSG="
set /p "COMMIT_MSG=Commit message (one line, no credentials): "
if not defined COMMIT_MSG (
    echo [FAIL] A commit message is required.
    goto :fail
)

choice /C YN /N /M "Commit these listed changes and push main to GitHub? [Y/N]: "
if errorlevel 2 (
    echo [INFO] Cancelled. No commit or push was made.
    goto :success
)

set "COMMIT_MSG_FILE=%TEMP%\xorja-update-message-%RANDOM%-%RANDOM%.txt"
powershell.exe -NoProfile -Command "[IO.File]::WriteAllText($env:COMMIT_MSG_FILE,$env:COMMIT_MSG,[Text.UTF8Encoding]::new($false))"
if errorlevel 1 (
    echo [FAIL] Could not prepare the commit message file.
    goto :fail
)

git commit -F "%COMMIT_MSG_FILE%"
set "COMMIT_RESULT=%ERRORLEVEL%"
del "%COMMIT_MSG_FILE%" >nul 2>&1
if not "%COMMIT_RESULT%"=="0" (
    echo [FAIL] Git commit failed. No push was attempted.
    goto :fail
)

echo [INFO] Pushing normally to GitHub main...
git push origin main
if errorlevel 1 (
    echo [FAIL] Push failed. The local commit is preserved; no force push was attempted.
    goto :fail
)

for /f "tokens=1" %%H in ('git ls-remote origin refs/heads/main 2^>nul') do set "REMOTE_HASH=%%H"
for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "LOCAL_HASH=%%H"
if not defined REMOTE_HASH (
    echo [FAIL] Push command returned success, but remote main could not be verified.
    goto :fail
)
if /I not "%REMOTE_HASH%"=="%LOCAL_HASH%" (
    echo [FAIL] Remote main does not match the local commit. Verify GitHub before retrying.
    goto :fail
)

echo.
echo [PASS] GitHub main now contains commit %LOCAL_HASH%.
echo [INFO] If Cloudflare Workers Builds is connected to main, its automatic build/deploy should start.
echo [INFO] Verify the result in Cloudflare Build History. No manual deploy was run.
goto :success

:success
echo.
if "%CHECK_ONLY%"=="1" exit /b 0
pause
exit /b 0

:fail
echo.
echo [STOP] Update did not complete. Review the error above. Existing project files were not deleted.
echo.
if "%CHECK_ONLY%"=="1" exit /b 1
pause
exit /b 1
