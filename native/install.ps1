$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'TumblrDownloader'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$exe = Join-Path $dir 'Host.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /r:System.Web.Extensions.dll "/out:$exe" "$PSScriptRoot\Host.cs"
if ($LASTEXITCODE) {throw 'Build failed'}
$file = Join-Path $dir 'local.tumblr_downloader.json'
$data = @{name='local.tumblr_downloader';description='Tumblr file organizer';path=$exe;type='stdio';allowed_extensions=@('tumblr-post-files@local.invalid')} | ConvertTo-Json
[IO.File]::WriteAllText($file,$data)
$key = 'HKCU:\Software\Mozilla\NativeMessagingHosts\local.tumblr_downloader'
New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value $file
Get-Item -Path $key
