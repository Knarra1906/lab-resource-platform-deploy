@echo off
pushd "%~dp0backend\lab-resource-platform"
if exist "C:\Users\NSR\.m2\wrapper\dists\apache-maven-3.9.16-bin\5grr65jo27hi51sujmtcldfovl\apache-maven-3.9.16\bin\mvn.cmd" (
    call "C:\Users\NSR\.m2\wrapper\dists\apache-maven-3.9.16-bin\5grr65jo27hi51sujmtcldfovl\apache-maven-3.9.16\bin\mvn.cmd" %*
) else (
    call mvnw.cmd %*
)
set ERR=%ERRORLEVEL%
popd
exit /b %ERR%
