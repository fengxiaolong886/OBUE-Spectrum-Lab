param([string]$Ffmpeg = 'ffmpeg', [string]$Ffprobe = 'ffprobe', [string]$Output = "$PSScriptRoot/export/OBUE.mp4")
$ErrorActionPreference = 'Stop'
$obueFrames = Join-Path $PSScriptRoot 'rendered'
node "$PSScriptRoot/render_movie.cjs" --out $obueFrames --ffmpeg $Ffmpeg --ffprobe $Ffprobe --resume
if ($LASTEXITCODE -ne 0) { throw '逐帧渲染失败' }
python "$PSScriptRoot/compose_movie.py" --frames $obueFrames --audio "$PSScriptRoot/mix.wav" --srt "$PSScriptRoot/subtitles.srt" --out $Output --ffmpeg $Ffmpeg --ffprobe $Ffprobe
if ($LASTEXITCODE -ne 0) { throw '音视频合成失败' }
python "$PSScriptRoot/qa_movie.py" --video $Output --out "$PSScriptRoot/export/qa" --ffmpeg $Ffmpeg --ffprobe $Ffprobe
if ($LASTEXITCODE -ne 0) { throw '成片检查失败' }
Write-Host "完成：$Output"
