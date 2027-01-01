@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0skrip\perbarui-data.ps1"
if errorlevel 1 echo GAGAL: data lama tetap dipakai.
pause
