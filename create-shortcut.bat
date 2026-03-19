@echo off
:: Creates a Nexus DS shortcut on the Desktop with the app icon
cd /d "%~dp0"

echo Creating desktop shortcut...

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "$s = $ws.CreateShortcut(\"$env:USERPROFILE\Desktop\Nexus DS.lnk\");" ^
  "$s.TargetPath = '%~dp0start.bat';" ^
  "$s.WorkingDirectory = '%~dp0';" ^
  "$s.IconLocation = '%~dp0assets\icon.ico,0';" ^
  "$s.Description = 'Nexus DS Data Science Workbench';" ^
  "$s.Save();"

echo.
echo   Done! "Nexus DS" shortcut created on your Desktop.
echo.
pause
