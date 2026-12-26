@echo off
rem IBB canli trafik endeksini trafik.js dosyasina yazar, sonra oyunu acar.
cd /d "%~dp0"
powershell -NoProfile -Command "try { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $r = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 12 'https://api.ibb.gov.tr/tkmservices/api/TrafficData/v1/TrafficIndex_Sc1_Cont').Content; $v = foreach ($k in 'TI','TI_An','TI_Av') { if ($r -match ($k + '\W+(\d+)')) { $k + ':' + $Matches[1] } else { throw 'veri yok' } }; $t = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds(); [IO.File]::WriteAllText((Join-Path (Get-Location) 'trafik.js'), 'window.__trafik={t:' + $t + ',' + ($v -join ',') + '};'); Write-Host 'Canli trafik alindi.' } catch { Write-Host 'Canli trafik alinamadi, saatlik ortalama kullanilacak.' $_ }"
if "%~1"=="yalniz-veri" exit /b
start "" "index.html"
