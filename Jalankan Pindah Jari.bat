@echo off
rem Membangun aplikasi lalu membukanya di http://localhost:4173.
rem Setelah di-install sebagai aplikasi (ikon "Install" di address bar Chrome/Edge),
rem Pindah Jari bisa dibuka dari Start Menu tanpa file ini.
cd /d "%~dp0"
call npm.cmd run app
