@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo Microsoft .NET Framework 4 compiler was not found. Use the website Desktop button instead.
  pause
  exit /b 1
)
"%CSC%" /nologo /target:winexe /optimize+ /out:"NOVA-Desktop.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "NovaDesktop.cs"
if errorlevel 1 (
  echo Build failed; no app started. Please send the error message.
  pause
  exit /b 1
)
start "" "%~dp0NOVA-Desktop.exe"
