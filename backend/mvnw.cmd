@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper startup script (only-script mode)
@REM ----------------------------------------------------------------------------
@echo off
setlocal EnableExtensions

set "WRAPPER_BASEDIR=%~dp0"
if "%WRAPPER_BASEDIR:~-1%"=="\" set "WRAPPER_BASEDIR=%WRAPPER_BASEDIR:~0,-1%"

if defined MAVEN_PROJECTBASEDIR goto :baseDirReady
set "MAVEN_PROJECTBASEDIR=%WRAPPER_BASEDIR%"
:baseDirReady

set "WRAPPER_PROPS=%WRAPPER_BASEDIR%\.mvn\wrapper\maven-wrapper.properties"
if not exist "%WRAPPER_PROPS%" (
  echo Cannot find "%WRAPPER_PROPS%" >&2
  exit /b 1
)

for /f "usebackq tokens=1,* delims==" %%A in ("%WRAPPER_PROPS%") do (
  if /i "%%A"=="distributionUrl" set "DISTRIBUTION_URL=%%B"
)

if not defined DISTRIBUTION_URL (
  echo distributionUrl is not set in "%WRAPPER_PROPS%" >&2
  exit /b 1
)

if defined MVNW_REPOURL (
  set "DISTRIBUTION_URL=%MVNW_REPOURL%/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip"
)

if not defined MAVEN_USER_HOME set "MAVEN_USER_HOME=%USERPROFILE%\.m2"
set "MVN_DISTS_DIR=%MAVEN_USER_HOME%\wrapper\dists"

for %%F in ("%DISTRIBUTION_URL%") do set "DIST_ZIP_NAME=%%~nxF"
set "DIST_NAME=%DIST_ZIP_NAME:-bin.zip=%"
set "DIST_NAME=%DIST_NAME:.zip=%"
set "DIST_DIR=%MVN_DISTS_DIR%\%DIST_NAME%"
set "MVN_CMD=%DIST_DIR%\%DIST_NAME%\bin\mvn.cmd"

if exist "%MVN_CMD%" goto :runMaven

echo Installing Maven Wrapper distribution (%DIST_NAME%)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; " ^
  "$url = '%DISTRIBUTION_URL%'; " ^
  "$targetDir = '%DIST_DIR%'; " ^
  "if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Path $targetDir -Force | Out-Null }; " ^
  "$tmpZip = Join-Path $targetDir ('download-' + [Guid]::NewGuid().ToString() + '.zip'); " ^
  "try { " ^
  "  if (Get-Command curl.exe -ErrorAction SilentlyContinue) { " ^
  "    & curl.exe -fsSL --ssl-no-revoke $url -o $tmpZip; " ^
  "    if ($LASTEXITCODE -ne 0) { throw 'curl download failed' } " ^
  "  } else { " ^
  "    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; " ^
  "    Invoke-WebRequest -Uri $url -OutFile $tmpZip -UseBasicParsing; " ^
  "  } " ^
  "  Expand-Archive -Path $tmpZip -DestinationPath $targetDir -Force; " ^
  "} finally { " ^
  "  if (Test-Path $tmpZip) { Remove-Item $tmpZip -Force } " ^
  "}"
if errorlevel 1 (
  echo Failed to download or extract %DISTRIBUTION_URL% >&2
  exit /b 1
)

if not exist "%MVN_CMD%" (
  for /f "delims=" %%P in ('dir /b /s "%DIST_DIR%\mvn.cmd" 2^>nul') do set "MVN_CMD=%%P"
)

if not exist "%MVN_CMD%" (
  echo Could not locate mvn.cmd inside "%DIST_DIR%" >&2
  exit /b 1
)

:runMaven
call "%MVN_CMD%" %*
exit /b %ERRORLEVEL%
