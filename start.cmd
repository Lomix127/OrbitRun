@echo off
setlocal
cd /d "%~dp0"
if not exist "orbit-run.jar" (
  echo Missing orbit-run.jar. Extract the whole ZIP before running.
  pause
  exit /b 1
)
where java >nul 2>nul
if errorlevel 1 (
  if exist "C:\java\jdk-21\bin\java.exe" (
    set "PATH=C:\java\jdk-21\bin;%PATH%"
  ) else (
    echo Install JDK 17 or 21 and add java to PATH first.
    pause
    exit /b 1
  )
)
echo Orbit Run - http://127.0.0.1:18628/
echo Keep this window open. Press Ctrl+C to stop the server.
start "" /b powershell.exe -NoProfile -NonInteractive -Command "$url='http://127.0.0.1:18628/';for($i=0;$i -lt 60;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2;if($r.Content.Contains('ORBIT ARCADE')){Start-Process $url;exit}}catch{};Start-Sleep -Seconds 1}"
java -jar "orbit-run.jar"
if errorlevel 1 pause
