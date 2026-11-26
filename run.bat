@echo off
cd /d "%~dp0"
echo Starting XORJA E-Commerce Platform on http://localhost:3000 ...
if not exist ".next" (
    call npm.cmd run build
)
call npm.cmd start
