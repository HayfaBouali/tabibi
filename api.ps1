function Api($method, $path, $body=$null, $token=$null) {
  $h = @{}
  if ($token) { $h.Authorization = "Bearer $token" }
  $uri = "http://localhost:5000$path"
  try {
    if ($body) {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 5))
      Invoke-RestMethod -Method $method -Uri $uri -Headers $h -ContentType "application/json; charset=utf-8" -Body $bytes
    } else { Invoke-RestMethod -Method $method -Uri $uri -Headers $h }
  } catch { $_.ErrorDetails.Message }
}