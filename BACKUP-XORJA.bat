@echo off
setlocal EnableExtensions
cd /d "%~dp0"

title XORJA Safe Project Backup

echo ==================================================
echo   XORJA - Create Safe Project Backup
echo ==================================================
echo.

for /f "delims=" %%T in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd_HHmmss'"') do set "STAMP=%%T"
if not defined STAMP (
    echo [ERROR] Could not generate backup timestamp.
    goto :fail
)

set "BACKUP_ROOT=%~dp0backups"
set "BACKUP_DIR=%BACKUP_ROOT%\xorja-backup-%STAMP%"
set "BACKUP_ZIP=%BACKUP_ROOT%\xorja-backup-%STAMP%.zip"

if not exist "%BACKUP_ROOT%" mkdir "%BACKUP_ROOT%"
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

echo [1/2] Copying source code and configuration safely...
echo       Excluding: node_modules, .next, .open-next, .wrangler, .git, backups
echo       Excluding secrets: .env, .env.local, .dev.vars, *.db, *.key, *.pem
echo.

robocopy "%~dp0." "%BACKUP_DIR%" /E /R:1 /W:1 /NFL /NDL /NJH /NJS ^
  /XD node_modules .next .open-next .wrangler .git backups _backup_legacy ^
  /XF .env .env.* .dev.vars* *.db *.db-journal *.log *.key *.pem tsconfig.tsbuildinfo

REM Robocopy exit codes 0-7 indicate success (1=files copied, 0=no change, etc.)
if %errorlevel% GEQ 8 (
    echo [ERROR] Backup file copy failed with robocopy exit code %errorlevel%.
    goto :fail
)

echo [2/2] Creating compressed archive...
powershell -NoProfile -Command "Compress-Archive -Path '%BACKUP_DIR%\*' -DestinationPath '%BACKUP_ZIP%' -Force"
if errorlevel 1 (
    echo [WARN] Zip compression failed, but folder backup is intact at:
    echo        %BACKUP_DIR%
    goto :done
)

echo.
echo ==================================================
echo   BACKUP COMPLETED SAFELY
echo   Folder  : %BACKUP_DIR%
echo   Archive : %BACKUP_ZIP%
echo   (Existing backups preserved; secrets excluded.)
echo ==================================================
echo.
pause
exit /b 0

:done
echo.
pause
exit /b 0

:fail
echo.
echo [FAILED] Backup did not complete.
echo.
pause
exit /b 1
