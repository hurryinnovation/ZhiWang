@echo off
setlocal
if not defined ORCA_CLI_COMMAND for %%I in (orca.exe) do set "ORCA_CLI_COMMAND=%%~$PATH:I"
if not defined ORCA_CLI_COMMAND (
  echo Run this demo from an Orca terminal or add the Orca CLI to PATH.
  pause
  exit /b 1
)
node.exe "%~dp0serve.mjs" --open
if errorlevel 1 pause
