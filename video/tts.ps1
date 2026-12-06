param([string]$Source = "$PSScriptRoot/narration.json", [string]$Output = "$PSScriptRoot/voice-raw")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
New-Item -ItemType Directory -Force -Path $Output | Out-Null
$obueCues = Get-Content -Raw -LiteralPath $Source -Encoding UTF8 | ConvertFrom-Json
$obueSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$obueSynth.SelectVoice('Microsoft Huihui Desktop')
$obueSynth.Rate = 2
$obueSynth.Volume = 100
for ($i = 0; $i -lt $obueCues.Count; $i++) {
    $obueFile = Join-Path $Output ('{0:D2}.wav' -f $i)
    $obueSynth.SetOutputToWaveFile($obueFile)
    $obueSynth.Speak($obueCues[$i].text)
    $obueSynth.SetOutputToNull()
}
$obueSynth.Dispose()
Write-Host "Generated $($obueCues.Count) Chinese narration clips with Microsoft Huihui Desktop."

