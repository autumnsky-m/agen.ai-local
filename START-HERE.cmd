@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1 || goto node_missing
where npm.cmd >nul 2>&1 || goto node_missing
where git.exe >nul 2>&1 || goto git_missing
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>=24||(m===22&&n>=12)?0:1)" || goto node_missing
node scripts/pc-check.mjs || goto failed
if /i "%~1"=="--check" goto done
if exist "node_modules" goto installed
echo 처음 설치하는 데 몇 분 걸릴 수 있습니다.
call npm.cmd ci --no-audit --no-fund || goto failed
:installed
if not exist "node_modules\.bin\next.cmd" goto incomplete
echo 프로젝트 검사를 시작합니다.
call npm.cmd run check-all || goto failed
echo 검사가 끝났습니다. Ready 표시가 나오면 브라우저에서 http://localhost:3000 을 여세요.
echo 이 창을 닫으면 개발 서버도 종료됩니다.
call npm.cmd run dev -- --hostname localhost --port 3000
if errorlevel 1 goto failed
:done
popd
exit /b 0
:node_missing
echo Node.js 24.x를 설치한 뒤 다시 실행해 주세요. https://nodejs.org/
goto failed
:git_missing
echo Git for Windows를 설치한 뒤 다시 실행해 주세요. https://git-scm.com/downloads/win
goto failed
:incomplete
echo node_modules 복사가 불완전합니다. 원본 폴더를 보존하고 새 빈 폴더에 다시 복사해 주세요.
:failed
echo 준비를 마치지 못했습니다. 새-PC-시작하기.md의 문제 해결 항목을 확인해 주세요.
popd
if /i not "%~1"=="--check" pause
exit /b 1
