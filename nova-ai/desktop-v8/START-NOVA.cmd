@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo Microsoft .NET Framework 4 compiler was not found.
  pause
  exit /b 1
)
if not exist "NOVA-Cat.exe" (
  "%CSC%" /nologo /target:winexe /optimize+ /out:"NOVA-Cat.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "NovaCat.cs"
  if errorlevel 1 (
    echo The cat could not be built. Please send the error.
    pause
    exit /b 1
  )
)
start "" "%~dp0NOVA-Cat.exe"
