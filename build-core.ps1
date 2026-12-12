$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = $PSScriptRoot
$output = Join-Path $root 'release'
$version = $null
$replace = $false
for ($i = 0; $i -lt $args.Count; $i++) {
  $option = $args[$i]
  if ($option -eq '--clean') {
    $replace = $true
    continue
  }
  if ($option -notin '--version', '--output' -or $i + 1 -ge $args.Count -or $args[$i + 1].StartsWith('--')) {
    throw "Invalid option or missing value: $option"
  }
  $i++
  if ($option -eq '--version') { $version = $args[$i] }
  else { $output = $args[$i] }
}

$manifestPath = Join-Path $root 'manifest.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($null -eq $version) { $version = $manifest.version }
$parts = $version.Split('.')
if ($version -notmatch '^(0|[1-9][0-9]{0,4})(\.(0|[1-9][0-9]{0,4})){0,3}$' -or
    @($parts | Where-Object { [int]$_ -gt 65535 }).Count -or
    -not @($parts | Where-Object { $_ -ne '0' }).Count) {
  throw "Invalid extension version: $version"
}

$required = 'manifest.json', 'popup.html', 'CHANGELOG.md', 'Change log.json'
$files = @($required | ForEach-Object { Get-Item -LiteralPath (Join-Path $root $_) })
foreach ($folder in 'src', 'icons', '_locales') {
  $files += @(Get-ChildItem -LiteralPath (Join-Path $root $folder) -File -Recurse -Force)
}

$rules = Get-Content -LiteralPath (Join-Path $root '.buildignore') -Encoding UTF8 |
  ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') }

[void][IO.Directory]::CreateDirectory($output)
$folderName = Split-Path $root -Leaf
$archivePath = [IO.Path]::GetFullPath((Join-Path $output ("${folderName}_v${version}_{0:yyyyMMdd}.zip" -f (Get-Date))))
if ((Test-Path -LiteralPath $archivePath) -and -not $replace) {
  throw "Archive already exists. Use --clean to replace it: $archivePath"
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$tempPath = "$archivePath.$([guid]::NewGuid().ToString('N')).tmp"
try {
  $archive = [IO.Compression.ZipFile]::Open($tempPath, [IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($file in ($files | Sort-Object FullName)) {
      $relative = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
      $ignored = $false
      foreach ($rule in $rules) {
        if ($rule.StartsWith('!')) {
          if ($relative -like $rule.Substring(1)) { $ignored = $false }
        } elseif ($relative -like $rule) { $ignored = $true }
      }
      if ($ignored -and $relative -notin $required) { continue }

      if ($relative -eq 'manifest.json' -and $version -ne $manifest.version) {
        $manifest.version = $version
        $entry = $archive.CreateEntry($relative, [IO.Compression.CompressionLevel]::Optimal)
        $writer = [IO.StreamWriter]::new($entry.Open(), [Text.UTF8Encoding]::new($false))
        try { $writer.WriteLine(($manifest | ConvertTo-Json -Depth 32)) }
        finally { $writer.Dispose() }
      } else {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $relative)
      }
    }
  } finally { $archive.Dispose() }

  if ($replace -and (Test-Path -LiteralPath $archivePath)) {
    [IO.File]::Replace($tempPath, $archivePath, [NullString]::Value)
  } else {
    [IO.File]::Move($tempPath, $archivePath)
  }
} finally {
  if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath }
}
Write-Output $archivePath
