@echo off
setlocal EnableExtensions
cd /d "%~dp0"

title Upload xorja.com to GitHub

REM ============================================================================
REM Configuration
REM ============================================================================
set "REPO_NAME=xorja.com"
set "GITHUB_USER=ahmedwasimprince018-hash"
set "REMOTE_URL=https://github.com/ahmedwasimprince018-hash/xorja.com.git"
set "BRANCH=main"

echo ==================================================
echo   Upload Project "%REPO_NAME%" to GitHub
echo ==================================================
echo.

REM 1. Locate Git and ensure it is on PATH
where git >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files\Git\cmd"
    if exist "C:\Program Files (x86)\Git\cmd\git.exe" set "PATH=%PATH%;C:\Program Files (x86)\Git\cmd"
    if exist "%LocalAppData%\Programs\Git\cmd\git.exe" set "PATH=%PATH%;%LocalAppData%\Programs\Git\cmd"
)

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git was not found on this PC.
    echo Please install Git for Windows from: https://git-scm.com/download/win
    echo.
    pause
    exit /b 1
)

REM 2. Initialize Git repository if needed
if not exist ".git" (
    echo [1/5] Initializing new Git repository...
    git init
    if errorlevel 1 goto :error
) else (
    echo [1/5] Existing Git repository found.
)

git branch -M %BRANCH%

REM 3. Ensure Git user.name and user.email are configured
set "GIT_NAME="
for /f "delims=" %%A in ('git config user.name 2^>nul') do set "GIT_NAME=%%A"
if defined GIT_NAME goto :check_email

echo.
set /p "GIT_NAME=Enter your Git author name (e.g. Your Name): "
if not defined GIT_NAME (
    echo [ERROR] Git user.name cannot be empty.
    goto :error
)
git config --global user.name "%GIT_NAME%"
if errorlevel 1 git config --local user.name "%GIT_NAME%"

:check_email
set "GIT_EMAIL="
for /f "delims=" %%A in ('git config user.email 2^>nul') do set "GIT_EMAIL=%%A"
if defined GIT_EMAIL goto :verify_ident

echo.
set /p "GIT_EMAIL=Enter your GitHub email address: "
if not defined GIT_EMAIL (
    echo [ERROR] Git user.email cannot be empty.
    goto :error
)
git config --global user.email "%GIT_EMAIL%"
if errorlevel 1 git config --local user.email "%GIT_EMAIL%"

:verify_ident
git var GIT_AUTHOR_IDENT >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git author identity is still invalid. Please check your name and email.
    goto :error
)

REM 4. Configure GitHub "origin" remote
set "CURRENT_REMOTE="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "CURRENT_REMOTE=%%A"

if not defined CURRENT_REMOTE goto :add_origin
if /i not "%CURRENT_REMOTE%"=="%REMOTE_URL%" goto :update_origin
echo [2/5] Remote "origin" is set to: %REMOTE_URL%
goto :stage_files

:add_origin
echo [2/5] Setting origin to: %REMOTE_URL%
git remote add origin "%REMOTE_URL%"
if errorlevel 1 goto :error
goto :stage_files

:update_origin
echo [2/5] Updating origin to: %REMOTE_URL%
git remote set-url origin "%REMOTE_URL%"
if errorlevel 1 goto :error

:stage_files
echo.
echo [3/5] Staging project files (respecting .gitignore)...
git add -A
if errorlevel 1 goto :error

git status --short

REM 5. Commit staged changes if any exist
git diff --cached --quiet
if errorlevel 1 goto :do_commit

echo.
echo [4/5] No new file changes to commit.
git rev-parse --verify HEAD >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Nothing to upload yet.
    goto :error
)
goto :do_push

:do_commit
echo.
set "COMMIT_MSG=Upload %REPO_NAME% project"
set /p "COMMIT_MSG=[4/5] Commit message [Upload %REPO_NAME% project]: "
git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto :error

:do_push
echo.
echo [5/5] Pushing to GitHub (%BRANCH%)...
echo (If prompted by Windows/Git Credential Manager, sign in to your GitHub account.)
echo.
git push -u origin %BRANCH%
if errorlevel 1 goto :push_error

echo.
echo ==================================================
echo   SUCCESS! "%REPO_NAME%" uploaded to GitHub.
echo   Remote: %REMOTE_URL%
echo ==================================================
echo.
pause
exit /b 0

:push_error
echo.
echo ==================================================
echo   [ERROR] Push to GitHub failed.
echo ==================================================
echo Common fixes:
echo  1. Verify the repository exists on GitHub:
echo     %REMOTE_URL%
echo  2. If the GitHub repo was created with a README or license, pull first:
echo     git pull origin %BRANCH% --allow-unrelated-histories
echo  3. If you entered the wrong URL, reset it with:
echo     git remote remove origin
echo     and run this bat file again.
echo.
pause
exit /b 1

:error
echo.
echo [FAILED] Upload stopped due to an error.
echo.
pause
exit /b 1
