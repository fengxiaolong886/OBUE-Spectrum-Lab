$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host '请先安装 Node.js 18 或更新版本，然后重新运行。'
    exit 1
}
Write-Host '课件地址：http://127.0.0.1:4173'
Write-Host '关闭本终端即可停止服务。'
node server.mjs
