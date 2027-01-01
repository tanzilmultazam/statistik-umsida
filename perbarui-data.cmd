@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0skrip\perbarui-data.ps1"
if errorlevel 1 echo GAGAL: data OpenAlex lama tetap dipakai.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0skrip\cek-kesiapan.ps1"
if errorlevel 1 echo GAGAL: hasil pemeriksaan situs yang lama tetap dipakai.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0skrip\cek-edisi.ps1"
if errorlevel 1 echo GAGAL: statistik edisi yang lama tetap dipakai.
pause
