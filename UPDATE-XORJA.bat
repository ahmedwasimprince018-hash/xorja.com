@echo off
setlocal EnableExtensions
cd /d "%~dp0"

title XORJA One-Click Production Update

REM ============================================================================
REM Configuration
REM Cloudflare Workers GitHub Integration automatically deploys when main pushes.
REM Set DIRECT_WRANGLER_DEPLOY=1 ONLY if you disabled GitHub auto-deploy in Cloudflare.
REM ============================================================================
set "EXPECTED_REPO=https://github.com/ahmedwasimprince018-hash/xorja.com.git"
set "EXPECTED_BRANCH=main"
set "PRODUCTION_URL=https://xorja.com"
set "WORKER_NAME=xorja-com"
set "DIRECT_WRANGLER_DEPLOY=0"

if /i "%~1"=="--direct-deploy" set "DIRECT_WRANGLER_DEPLOY=1"

echo ==================================================
echo   XORJA - One-Click Production Update
echo   Repository : %EXPECTED_REPO%
echo   Worker     : %WORKER_NAME%
echo   Live URL   : %PRODUCTION_URL%
echo ==================================================
echo.

REM 1. Check Node.js, npm, and Git
where node >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
)
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install Node.js 20+ and try again.
    goto :fail
)

where git >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files\Git\cmd"
    if exist "C:\Program Files (x86)\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files (x86)\Git\cmd"
    if exist "%LocalAppData%\Programs\Git\cmd\git.exe" set "PATH=%PATH%;%LocalAppData%\Programs\Git\cmd"
)
where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git was not found on this PC.
    goto :fail
)

REM 2. Check Git repository, remote URL, and branch
if not exist ".git" (
    echo [ERROR] This folder is not a Git repository.
    goto :fail
)

set "CURRENT_REMOTE="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "CURRENT_REMOTE=%%A"
if not defined CURRENT_REMOTE (
    echo [ERROR] Git remote "origin" is not configured.
    goto :fail
)
if /i not "%CURRENT_REMOTE%"=="%EXPECTED_REPO%" (
    echo [ERROR] Remote "origin" mismatch.
    echo         Found   : %CURRENT_REMOTE%
    echo         Expected: %EXPECTED_REPO%
    goto :fail
)

set "CURRENT_BRANCH="
for /f "delims=" %%A in ('git branch --show-current 2^>nul') do set "CURRENT_BRANCH=%%A"
if /i not "%CURRENT_BRANCH%"=="%EXPECTED_BRANCH%" (
    echo [ERROR] Current branch is "%CURRENT_BRANCH%". Switch to "%EXPECTED_BRANCH%" before deploying.
    goto :fail
)

echo [1/9] Git remote and branch (%CURRENT_BRANCH%) verified.

REM 3. Validate npm dependencies
echo [2/9] Validating npm dependencies...
if not exist "node_modules" (
    call npm.cmd install
    if errorlevel 1 goto :fail
)
if not exist "node_modules\@opennextjs\cloudflare" (
    call npm.cmd install
    if errorlevel 1 goto :fail
)
call npm.cmd ls --depth=0 >nul 2>&1
if errorlevel 1 (
    echo [WARN] Missing or mismatched npm packages detected. Running npm install...
    call npm.cmd install
    if errorlevel 1 goto :fail
)

REM 4. Validate Prisma schemas & generate Prisma Client
echo [3/9] Validating Prisma schemas and generating client...
set "DATABASE_URL=postgresql://validate:validate@localhost:5432/xorja"
set "DATABASE_URL_UNPOOLED=postgresql://validate:validate@localhost:5432/xorja"
call npx.cmd prisma validate --schema prisma/schema.postgresql.prisma
if errorlevel 1 goto :fail
set "DATABASE_URL="
set "DATABASE_URL_UNPOOLED="

call npx.cmd prisma generate --schema prisma/schema.prisma
if errorlevel 1 goto :fail

REM 5. TypeScript and Next.js production build checks
echo [4/9] Running TypeScript check...
call npm.cmd run typecheck
if errorlevel 1 goto :fail

echo [5/9] Running Next.js production build check...
call npm.cmd run build
if errorlevel 1 goto :fail

REM 6. Cloudflare OpenNext Worker build validation
echo [6/9] Running Cloudflare OpenNext build validation (%WORKER_NAME%)...
call npm.cmd run cf:build
if errorlevel 1 (
    echo [ERROR] Cloudflare OpenNext build failed. Fix the errors above before pushing.
    goto :fail
)

REM 7. Show summary of modified files and commit safely
echo.
echo [7/9] Modified / untracked files summary:
git status --short
echo.

set "HAS_CHANGES=0"
for /f "delims=" %%A in ('git status --porcelain') do set "HAS_CHANGES=1"

if "%HAS_CHANGES%"=="0" goto :check_unpushed

set "COMMIT_MSG=Update XORJA website"
set /p "COMMIT_MSG=[8/9] Enter commit message [Update XORJA website]: "
if not defined COMMIT_MSG set "COMMIT_MSG=Update XORJA website"

git add -A
if errorlevel 1 goto :fail

REM Security guard: Ensure secrets and local databases are NEVER staged
git diff --cached --name-only | powershell -NoProfile -Command "$paths = @($input); if ($paths | Where-Object { (($_ -match '(^|[\\/])\.env($|\.)') -and ($_ -notmatch '(^|[\\/])\.env\.example$')) -or ($_ -match '(^|[\\/])\.dev\.vars') -or ($_ -match '\.(db|db-journal|pem|key)$') }) { exit 1 }"
if errorlevel 1 goto :secret_blocked

for /f "delims=" %%F in ('git diff --cached --name-only') do (
    if /i "%%F"==".env" goto :secret_blocked
    if /i "%%F"==".env.local" goto :secret_blocked
    if /i "%%F"==".dev.vars" goto :secret_blocked
    if /i "%%F"=="prisma/dev.db" goto :secret_blocked
)

git diff --cached --quiet
if not errorlevel 1 (
    echo [INFO] No staged changes to commit.
    goto :push_step
)

git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto :fail
goto :push_step

:check_unpushed
echo [8/9] Working tree clean. Checking if local commits need to be pushed...

:push_step
echo [9/9] Pushing %EXPECTED_BRANCH% to GitHub...
git push origin %EXPECTED_BRANCH%
if errorlevel 1 (
    echo [ERROR] git push failed. Resolve remote conflicts (never force-push) and retry.
    goto :fail
)

if "%DIRECT_WRANGLER_DEPLOY%"=="1" goto :run_direct_deploy

echo.
echo ==================================================
echo   PUSH SUCCEEDED - CLOUDFLARE AUTO-DEPLOY TRIGGERED
echo ==================================================
echo   GitHub Repo    : %EXPECTED_REPO%
echo   Branch         : %EXPECTED_BRANCH%
echo   Worker Target  : %WORKER_NAME%
echo   Production URL : %PRODUCTION_URL%
echo.
echo   Cloudflare Workers GitHub integration will now build and deploy automatically.
echo   Check build status in Cloudflare Dashboard ^> Workers ^& Pages ^> %WORKER_NAME%.
echo ==================================================
echo.
pause
exit /b 0

:run_direct_deploy
echo.
echo [DEPLOY] Running direct Cloudflare Workers deployment via OpenNext...
call npm.cmd run cf:deploy
if errorlevel 1 (
    echo [ERROR] Cloudflare deployment failed. See error details above.
    goto :fail
)

echo.
echo ==================================================
echo   DEPLOYMENT SUCCEEDED!
echo   Production URL : %PRODUCTION_URL%
echo   Worker         : %WORKER_NAME%
echo ==================================================
echo.
pause
exit /b 0

:secret_blocked
echo [SECURITY ERROR] Sensitive file detected in Git staging!
echo No commit or push was made. Remove the sensitive file from staging, then retry.
goto :fail

:fail
echo.
echo ==================================================
echo   [FAILED] Update stopped. Production was NOT updated.
echo ==================================================
echo.
pause
exit /b 1
