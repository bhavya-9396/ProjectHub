$ErrorActionPreference = 'Stop'
if (-not $rail) { $rail = (Get-Command railway.cmd).Source }
if ((git branch --show-current) -ne 'main' -or (git status --porcelain --untracked-files=no)) { throw 'Deploy committed main only.' }
$sha = git rev-parse HEAD
$state = & $rail status --json | ConvertFrom-Json
if ($state.id -ne '27a0cc13-fc16-4017-9520-e307bf3f5caa') { throw 'Unexpected Railway project.' }
$target = @('--service','projecthub','--environment','production')
$d = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid()))
git archive --format=zip -o "$d\source.zip" HEAD src public postman package.json package-lock.json README.md API_DOCUMENTATION.md TEST_REPORT.md
if ($LASTEXITCODE) { throw 'Archive failed' }
Expand-Archive -LiteralPath "$d\source.zip" -DestinationPath "$d\app"
& $rail variable set "APP_REVISION=$sha" --skip-deploys @target
if ($LASTEXITCODE) { throw 'Revision update failed' }
& $rail up "$d\app" --path-as-root --detach -m "ProjectHub $sha" @target
if ($LASTEXITCODE) { throw 'Upload failed' }
Write-Output "Uploaded $sha. Verify service status before announcing release."
