param([string]$Container = "supabase_db_larngear26-passport")
$ErrorActionPreference = "Stop"
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$repoRoot = Split-Path $PSScriptRoot -Parent
$runId = [guid]::NewGuid().ToString("N").Substring(0, 12)
$createdDatabases = @()
function Invoke-TestSql([string]$Database, [string]$Sql) {
    $result = $Sql | docker exec -i $Container psql -X -A -t -U postgres -d $Database -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) { throw "SQL failed in $Database" }
    return $result
}
try {
    foreach ($scenario in @("fresh", "upgrade")) {
        $database = "codex_messages_" + $scenario + "_" + $runId
        docker exec $Container createdb -U postgres $database
        if ($LASTEXITCODE -ne 0) { throw "Could not create $database" }
        $createdDatabases += $database
        # Minimal Auth FK fixture; this does not test the GoTrue service.
        Invoke-TestSql $database "CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY, email text); CREATE EXTENSION pgtap; GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;" | Out-Null
        $migrations = Get-ChildItem (Join-Path $repoRoot "supabase/migrations/*.sql") | Sort-Object Name
        foreach ($migration in $migrations) {
            if ($scenario -eq "upgrade" -and $migration.Name -eq "20261213090000_messages_storage_permissions.sql") {
                Invoke-TestSql $database "INSERT INTO auth.users (id, email) VALUES ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'upgrade@example.test'); INSERT INTO public.admins (id, auth_user_id) VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'); INSERT INTO public.messages (id, kind, author_admin_id, content) VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'announcement', 'ffffffff-ffff-4fff-8fff-ffffffffffff', 'Existing broadcast');" | Out-Null
            }
            Invoke-TestSql $database (Get-Content -LiteralPath $migration.FullName -Raw -Encoding utf8) | Out-Null
        }
        if ($scenario -eq "upgrade") {
            $preserved = Invoke-TestSql $database "SELECT count(*) FROM public.messages WHERE id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' AND content = 'Existing broadcast' AND deleted_at IS NULL;"
            if (($preserved -join "").Trim() -ne "1") { throw "Upgrade changed the existing broadcast" }
        }
        $tap = Invoke-TestSql $database (Get-Content (Join-Path $repoRoot "supabase/tests/messages.test.sql") -Raw -Encoding utf8)
        if (($tap -match "^not ok").Count -gt 0 -or ($tap -match "^1\.\.33$").Count -ne 1 -or ($tap -match "^ok [0-9]+(?: |$)").Count -ne 33) {
            $tap | Write-Output
            throw "pgTAP assertions failed or incomplete"
        }
        Write-Output "$scenario : 33/33 pgTAP checks passed without seed.sql"
        if ($scenario -eq "upgrade") { Write-Output "Existing broadcast preserved across upgrade" }
        $treeTap = Invoke-TestSql $database (Get-Content (Join-Path $repoRoot "supabase/tests/messages-tree.test.sql") -Raw -Encoding utf8)
        if (($treeTap -match "^not ok").Count -gt 0 -or ($treeTap -match "^1\.\.17$").Count -ne 1 -or ($treeTap -match "^ok [0-9]+(?: |$)").Count -ne 17) {
            $treeTap | Write-Output
            throw "Tree pgTAP assertions failed or incomplete"
        }
        Write-Output "$scenario : 17/17 Christmas tree pgTAP checks passed"
        $plan = Invoke-TestSql $database (Get-Content (Join-Path $repoRoot "supabase/benchmarks/messages-explain.sql") -Raw -Encoding utf8)
        if (-not ($plan -match "Index Scan using idx_messages_house_created_at") -or
            -not ($plan -match "Index Scan using idx_messages_broadcast_created_at") -or
            -not ($plan -match "Merge Append")) {
            $plan | Write-Output
            throw "Expected feed indexes were not used by the benchmark"
        }
        $plan | Write-Output
        $remaining = Invoke-TestSql $database "SELECT count(*) FROM public.messages;"
        $expectedRemaining = if ($scenario -eq "upgrade") { "1" } else { "0" }
        if (($remaining -join "").Trim() -ne $expectedRemaining) { throw "Test fixtures did not roll back" }
        if ($scenario -eq "upgrade") {
            $preservedAfterTests = Invoke-TestSql $database "SELECT count(*) FROM public.messages WHERE id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' AND content = 'Existing broadcast' AND deleted_at IS NULL;"
            if (($preservedAfterTests -join "").Trim() -ne "1") { throw "Tests changed the existing broadcast" }
        }
        Write-Output "$scenario : benchmark indexes verified; fixtures rolled back"
        Invoke-TestSql $database "INSERT INTO public.campers(id, lg_id) VALUES ('fa000000-0000-4000-8000-000000000001', 'TREE-RACE');" | Out-Null
        $jobs = @()
        try {
            foreach ($decoration in @("bell", "cookie")) {
                $jobs += Start-Job -ArgumentList $Container,$database,$decoration -ScriptBlock {
                    param($container, $database, $decoration)
                    $sql = "BEGIN; SET LOCAL ROLE service_role; INSERT INTO public.messages (kind, author_camper_id, created_at, decoration, display_name, content) VALUES ('message','fa000000-0000-4000-8000-000000000001','2026-12-13 17:01:00+00','$decoration','Race','Concurrent post') ON CONFLICT (author_camper_id, tree_day) WHERE decoration IS NOT NULL DO NOTHING RETURNING 'inserted'; SELECT pg_sleep(2); COMMIT;"
                    $sql | docker exec -i $container psql -X -q -A -t -U postgres -d $database -v ON_ERROR_STOP=1
                    if ($LASTEXITCODE -ne 0) { throw "Concurrent insert failed" }
                }
            }
            $result = $jobs | Receive-Job -Wait
            if (($result -match '^inserted$').Count -ne 1) { throw "Expected exactly one successful concurrent post" }
            $raceCount = Invoke-TestSql $database "SELECT count(*) FROM public.messages WHERE author_camper_id = 'fa000000-0000-4000-8000-000000000001';"
            if (($raceCount -join "").Trim() -ne "1") { throw "Wrong persisted post count after concurrent submissions" }
            Write-Output "$scenario : concurrent submissions stored exactly one row"
        } finally {
            $jobs | Remove-Job -Force
        }
    }
} finally {
    foreach ($database in $createdDatabases) {
        docker exec $Container dropdb -U postgres $database
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove test database $database" }
    }
}
