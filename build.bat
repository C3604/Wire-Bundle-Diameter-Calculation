@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-core.ps1" %*
exit /b %ERRORLEVEL%
