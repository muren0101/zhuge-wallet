$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$port = 8090
$prefix = "http://localhost:$port/"
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)

try {
  $listener.Start()
  Write-Host "草船钱包本地网页服务已启动：$prefix"
  Write-Host "打开：http://localhost:$port/demo.html"
  Write-Host "按 Ctrl+C 停止服务。"
} catch {
  Write-Host "启动失败：$($_.Exception.Message)"
  Write-Host "如果提示权限问题，请右键 PowerShell 以管理员身份运行，或换端口。"
  exit 1
}

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $requestPath = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart("/"))
  if ([string]::IsNullOrWhiteSpace($requestPath)) {
    $requestPath = "demo.html"
  }

  $filePath = Join-Path $PSScriptRoot $requestPath
  $resolvedRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
  $resolvedFile = [System.IO.Path]::GetFullPath($filePath)

  if (!$resolvedFile.StartsWith($resolvedRoot) -or !(Test-Path -LiteralPath $resolvedFile -PathType Leaf)) {
    $context.Response.StatusCode = 404
    $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not found")
  } else {
    $extension = [System.IO.Path]::GetExtension($resolvedFile).ToLowerInvariant()
    $contentType = switch ($extension) {
      ".html" { "text/html; charset=utf-8" }
      ".css" { "text/css; charset=utf-8" }
      ".js" { "application/javascript; charset=utf-8" }
      ".png" { "image/png" }
      ".jpg" { "image/jpeg" }
      ".jpeg" { "image/jpeg" }
      default { "application/octet-stream" }
    }
    $context.Response.ContentType = $contentType
    $bytes = [System.IO.File]::ReadAllBytes($resolvedFile)
  }

  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.OutputStream.Close()
}
