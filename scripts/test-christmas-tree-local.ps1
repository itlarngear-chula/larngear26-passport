$ErrorActionPreference = "Stop"
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$root = Split-Path $PSScriptRoot -Parent
Push-Location $root
$db = "it137_" + [guid]::NewGuid().ToString("N").Substring(0,8)
$rest = "postgrest_" + $db
$container = "supabase_db_larngear26-passport"
$startedDb = $false
$startedRest = $false
$app = $null
$proxy = $null
$proxyFile = Join-Path $env:TEMP ($db + '.mjs')
$log = Join-Path $env:TEMP ($db + ".log")
$err = Join-Path $env:TEMP ($db + ".err")
$savedEnv = @{}
foreach ($key in @("SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","IT137_ANON_KEY","IT139_TEST_JWT_SECRET","NODE_ENV","PGRST_DB_URI","PGRST_JWT_SECRET")) {
    $savedEnv[$key] = [Environment]::GetEnvironmentVariable($key, "Process")
}
function Run-Sql([string]$sql) {
    $sql | docker exec -i $container psql -X -q -v ON_ERROR_STOP=1 -U postgres -d $db
    if ($LASTEXITCODE -ne 0) { throw "SQL fixture or migration failed" }
}
try {
    foreach ($port in @(3117,55431,55432)) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            throw "Test port $port is already in use"
        }
    }
    $config = pnpm exec supabase status -o json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or $config.API_URL -ne "http://127.0.0.1:54321" -or
        -not $config.JWT_SECRET -or -not $config.SERVICE_ROLE_KEY -or -not $config.ANON_KEY) {
        throw "Expected a running local Supabase stack with its local JWT keys"
    }
    $baseDb = [uri]$config.DB_URL
    if ($baseDb.Host -notin @("localhost","127.0.0.1")) { throw "Not a local database" }
    docker exec $container createdb -U postgres $db
    if ($LASTEXITCODE -ne 0) { throw "Could not create isolated test database" }
    $startedDb = $true
    Run-Sql "CREATE PUBLICATION supabase_realtime; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY, email text); CREATE SCHEMA storage; CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); CREATE TABLE storage.objects (bucket_id text); GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;"
    foreach ($migration in (Get-ChildItem supabase/migrations/*.sql | Sort-Object Name)) {
        Run-Sql (Get-Content $migration.FullName -Raw -Encoding utf8)
    }
    Run-Sql (Get-Content supabase/tests/messages-security.sql -Raw -Encoding utf8)
    Write-Output "PASS RLS, effective grants, RPC permissions and Realtime publication check"
    Run-Sql (Get-Content supabase/seed.sql -Raw -Encoding utf8)
    Run-Sql "INSERT INTO auth.users(id) VALUES ('ab000000-0000-4000-8000-000000000010'), ('ab000000-0000-4000-8000-000000000012'); INSERT INTO public.admins(id,auth_user_id) VALUES ('ab000000-0000-4000-8000-000000000011','ab000000-0000-4000-8000-000000000010');"

    $env:PGRST_DB_URI = "postgresql://" + $baseDb.UserInfo + "@" + $container + ":5432/" + $db
    $env:PGRST_JWT_SECRET = $config.JWT_SECRET
    docker run -d --name $rest --network supabase_network_larngear26-passport -p 127.0.0.1:55432:3000 -e PGRST_DB_URI -e PGRST_JWT_SECRET -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon public.ecr.aws/supabase/postgrest:v16.6 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not start isolated PostgREST" }
    $startedRest = $true
    Remove-Item Env:PGRST_DB_URI,Env:PGRST_JWT_SECRET
    # Supabase-js expects the gateway's /rest/v1 prefix. The isolated service
    # runs PostgREST directly, so this loopback adapter strips that prefix.
    @'
import { createServer, request } from "node:http";
createServer((req, res) => {
  if (!req.url.startsWith("/rest/v1/")) return res.writeHead(404).end();
  const upstream = request({
    hostname: "127.0.0.1",
    port: 55432,
    path: req.url.slice(8),
    method: req.method,
    headers: req.headers,
  }, (reply) => {
    res.writeHead(reply.statusCode, reply.headers);
    reply.pipe(res);
  });
  upstream.on("error", () => res.writeHead(502).end());
  req.pipe(upstream);
}).listen(55431, "127.0.0.1");
'@ | Set-Content -Encoding utf8 -LiteralPath $proxyFile
    $proxy = Start-Process -FilePath (Get-Command node).Source -ArgumentList ('"' + $proxyFile + '"') -WindowStyle Hidden -PassThru
    $env:SUPABASE_URL = "http://127.0.0.1:55431"
    $env:SUPABASE_SERVICE_ROLE_KEY = $config.SERVICE_ROLE_KEY
    $env:IT137_ANON_KEY = $config.ANON_KEY
    $env:NODE_ENV = "development"
    $app = Start-Process -FilePath (Get-Command node).Source -ArgumentList "node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port","3117" -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError $err
    $ready = $false
    for ($i=0; $i -lt 60; $i++) {
        if ($app.HasExited) { break }
        try {
            $probe = Invoke-WebRequest http://localhost:3117/api/messages -SkipHttpErrorCheck -TimeoutSec 5
            if ($probe.StatusCode -eq 401) { $ready = $true; break }
        } catch { }
        Start-Sleep -Milliseconds 500
    }
    if (-not $ready) { throw "Test app did not become ready" }
    $env:IT139_TEST_JWT_SECRET = $config.JWT_SECRET
    node scripts/test-christmas-tree-http.mjs
    if ($LASTEXITCODE -ne 0) { throw "HTTP integration failed" }
} catch {
    if (Test-Path $log) { Get-Content $log -Tail 25 }
    if (Test-Path $err) { Get-Content $err -Tail 25 }
    if ($startedRest) { docker logs --tail 12 $rest 2>&1 | Write-Output }
    throw
} finally {
    if ($app -and -not $app.HasExited) { & "$env:SystemRoot\System32\taskkill.exe" /PID $app.Id /T /F | Out-Null }
    if ($proxy -and -not $proxy.HasExited) { Stop-Process -Id $proxy.Id }
    if (Test-Path -LiteralPath $proxyFile) { Remove-Item -LiteralPath $proxyFile }
    if ($startedRest) { docker rm -f $rest | Out-Null }
    if ($startedDb) { docker exec $container dropdb -U postgres $db }
    foreach ($key in $savedEnv.Keys) { [Environment]::SetEnvironmentVariable($key, $savedEnv[$key], "Process") }
    Pop-Location
}
