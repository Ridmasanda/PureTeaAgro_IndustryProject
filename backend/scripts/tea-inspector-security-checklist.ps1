param(
    [string] $ApiBaseUrl = $env:API_BASE_URL,
    [string] $FarmerId = $env:INSPECTOR_B_FARMER_ID,
    [string] $VisitId = $env:INSPECTOR_B_VISIT_ID
)

$ErrorActionPreference = 'Stop'

if (-not $ApiBaseUrl) { $ApiBaseUrl = 'http://localhost:5000/api' }
$ApiBaseUrl = $ApiBaseUrl.TrimEnd('/')

$requiredVariables = @(
    'INSPECTOR_A_TOKEN',
    'INSPECTOR_B_TOKEN',
    'PENDING_INSPECTOR_TOKEN'
)
foreach ($name in $requiredVariables) {
    if (-not [Environment]::GetEnvironmentVariable($name)) {
        throw "Set `$env:$name before running this checklist."
    }
}
if (-not $FarmerId -or -not $VisitId) {
    throw 'Set INSPECTOR_B_FARMER_ID and INSPECTOR_B_VISIT_ID to existing records.'
}

$script:checks = [System.Collections.Generic.List[object]]::new()
$script:dummyId = '00000000-0000-4000-8000-000000000001'

function Invoke-Api {
    param(
        [string] $Token,
        [string] $Method,
        [string] $Path,
        [object] $Body
    )

    $request = @{
        Uri = "$ApiBaseUrl$Path"
        Method = $Method
        Headers = @{ Authorization = "Bearer $Token" }
        UseBasicParsing = $true
        ErrorAction = 'Stop'
    }
    if ($null -ne $Body) {
        $request.ContentType = 'application/json'
        $request.Body = ConvertTo-Json -InputObject $Body -Depth 10 -Compress
    }

    try {
        $response = Invoke-WebRequest @request
        $status = [int]$response.StatusCode
        $content = [string]$response.Content
    } catch {
        $httpResponse = $_.Exception.Response
        if ($null -eq $httpResponse) { throw }

        $status = [int]$httpResponse.StatusCode
        $reader = [System.IO.StreamReader]::new($httpResponse.GetResponseStream())
        try {
            $content = $reader.ReadToEnd()
        } finally {
            $reader.Dispose()
        }
    }

    $parsedBody = $null
    if ($content) {
        try {
            $parsedBody = ConvertFrom-Json -InputObject $content -ErrorAction Stop
        } catch {
            $parsedBody = $content
        }
    }
    return [pscustomobject]@{ Status = $status; Body = $parsedBody }
}

function Add-Check {
    param(
        [string] $Name,
        [bool] $Passed,
        [string] $Detail
    )

    $script:checks.Add([pscustomobject]@{
        Check = $Name
        Result = if ($Passed) { 'PASS' } else { 'FAIL' }
        Detail = $Detail
    })
}

function Test-Denied {
    param(
        [string] $Name,
        [object] $Response,
        [int[]] $ExpectedStatuses = @(403, 404)
    )
    $accepted = $ExpectedStatuses -contains $Response.Status
    Add-Check $Name $accepted "HTTP $($Response.Status); expected $($ExpectedStatuses -join ' or ')."
}

function Test-CollectionExcludesId {
    param(
        [string] $Token,
        [string] $Path,
        [string] $CollectionProperty,
        [string] $TargetId,
        [string] $Name
    )

    $pageSize = 50
    $firstPage = Invoke-Api $Token 'GET' "$Path?page=1&pageSize=$pageSize" $null
    if ($firstPage.Status -ne 200) {
        Add-Check $Name $false "HTTP $($firstPage.Status) while reading the collection."
        return
    }

    $found = $false
    $pageCount = [Math]::Ceiling([double]$firstPage.Body.total / $pageSize)
    for ($pageNumber = 1; $pageNumber -le $pageCount; $pageNumber++) {
        $page = if ($pageNumber -eq 1) {
            $firstPage
        } else {
            Invoke-Api $Token 'GET' "$Path?page=$pageNumber&pageSize=$pageSize" $null
        }
        if ($page.Status -ne 200) {
            Add-Check $Name $false "HTTP $($page.Status) while reading collection page $pageNumber."
            return
        }

        $property = $page.Body.PSObject.Properties[$CollectionProperty]
        if ($property) {
            foreach ($item in $property.Value) {
                if ([string]$item.id -eq $TargetId) {
                    $found = $true
                    break
                }
            }
        }
        if ($found) { break }
    }

    Add-Check $Name (-not $found) "Target id present in inspector A collection: $found."
}

$inspectorAToken = [Environment]::GetEnvironmentVariable('INSPECTOR_A_TOKEN')
$inspectorBToken = [Environment]::GetEnvironmentVariable('INSPECTOR_B_TOKEN')
$pendingToken = [Environment]::GetEnvironmentVariable('PENDING_INSPECTOR_TOKEN')

# Confirm fixture records exist under inspector B before using them for negative checks.
$farmerResponse = Invoke-Api $inspectorBToken 'GET' "/tea-inspector/farmers/$FarmerId" $null
Add-Check 'Inspector B can read the selected farmer fixture' ($farmerResponse.Status -eq 200) "HTTP $($farmerResponse.Status)."
$visitResponse = Invoke-Api $inspectorBToken 'GET' "/tea-inspector/visits/$VisitId" $null
Add-Check 'Inspector B can read the selected visit fixture' ($visitResponse.Status -eq 200) "HTTP $($visitResponse.Status)."

if ($farmerResponse.Status -eq 200) {
    Test-CollectionExcludesId $inspectorAToken '/tea-inspector/farmers' 'items' $FarmerId `
        'Inspector A farmer list excludes inspector B farmer'
    Test-Denied 'Inspector A cannot read inspector B farmer details' `
        (Invoke-Api $inspectorAToken 'GET' "/tea-inspector/farmers/$FarmerId" $null)
    Test-Denied 'Inspector A cannot read inspector B farmer lands' `
        (Invoke-Api $inspectorAToken 'GET' "/tea-inspector/farmers/$FarmerId/lands" $null)
    Test-Denied 'Inspector A cannot read inspector B agrochemical records' `
        (Invoke-Api $inspectorAToken 'GET' "/tea-inspector/farmers/$FarmerId/agrochemical-records" $null)

    $unsupportedEdit = Invoke-Api $inspectorAToken 'PUT' "/tea-inspector/farmers/$FarmerId" @{}
    Add-Check 'Farmer records have no public edit route' `
        (@(404, 405) -contains $unsupportedEdit.Status) `
        "HTTP $($unsupportedEdit.Status); expected 404 or 405."
}

if ($visitResponse.Status -eq 200 -and $visitResponse.Body.visit) {
    $visit = $visitResponse.Body.visit
    Test-CollectionExcludesId $inspectorAToken '/tea-inspector/visits' 'items' $VisitId `
        'Inspector A visit list excludes inspector B visit'
    Test-Denied 'Inspector A cannot read inspector B visit details' `
        (Invoke-Api $inspectorAToken 'GET' "/tea-inspector/visits/$VisitId" $null)

    if ($visit.followUpRequired) {
        Add-Check 'Inspector A cannot edit inspector B visit' $false `
            'Choose a B visit without a follow-up; the edit probe must be a no-op.'
    } else {
        $noOpVisit = @{
            farmerId = $visit.farmerId
            teaLandId = $visit.teaLandId
            visitDate = $visit.visitDate
            visitTime = $visit.visitTime
            adviceCategory = $visit.adviceCategory
            adviceText = $visit.adviceText
            followUpRequired = $false
            nextVisitDate = $null
        }
        Test-Denied 'Inspector A cannot edit inspector B visit' `
            (Invoke-Api $inspectorAToken 'PUT' "/tea-inspector/visits/$VisitId" $noOpVisit)
    }
}

# Only use an already-read B alert, so even a broken authorization check would not change it.
$alertsResponse = Invoke-Api $inspectorBToken 'GET' '/tea-inspector/alerts?page=1&pageSize=50' $null
$safeAlert = $null
if ($alertsResponse.Status -eq 200 -and $alertsResponse.Body.alerts) {
    $safeAlert = $alertsResponse.Body.alerts | Where-Object { $_.isRead } | Select-Object -First 1
}
if ($safeAlert) {
    Test-CollectionExcludesId $inspectorAToken '/tea-inspector/alerts' 'alerts' $safeAlert.id `
        'Inspector A alert list excludes inspector B alert'
    Test-Denied 'Inspector A cannot mark inspector B alert as read' `
        (Invoke-Api $inspectorAToken 'PATCH' "/tea-inspector/alerts/$($safeAlert.id)/read" $null)
} else {
    Add-Check 'Inspector A cannot mark inspector B alert as read' $false `
        'No already-read alert was available for a non-mutating ownership probe.'
}

# The shared router guard must reject a pending inspector before any route handler runs.
$pendingPaths = @(
    @('GET', '/dashboard', $null),
    @('GET', '/alerts', $null),
    @('GET', '/alerts/unread-count', $null),
    @('POST', '/alerts/mark-all-read', @{}),
    @('PATCH', "/alerts/$script:dummyId/read", $null),
    @('GET', '/me/notification-settings', $null),
    @('PUT', '/me/notification-settings', @{}),
    @('PUT', '/me/password', @{}),
    @('GET', '/me', $null),
    @('PUT', '/me', @{}),
    @('POST', '/support/tickets', @{}),
    @('GET', '/support/faqs', $null),
    @('GET', '/areas', $null),
    @('GET', '/farmers', $null),
    @('GET', "/farmers/$script:dummyId/lands", $null),
    @('GET', "/farmers/$script:dummyId/agrochemical-records", $null),
    @('GET', "/farmers/$script:dummyId", $null),
    @('POST', '/visits', @{}),
    @('GET', '/visits', $null),
    @('GET', '/visits/recent', $null),
    @('GET', '/visits/today', $null),
    @('GET', '/visits/upcoming', $null),
    @('GET', '/visits/follow-ups-due', $null),
    @('GET', "/visits/$script:dummyId", $null),
    @('PUT', "/visits/$script:dummyId", @{})
)
foreach ($endpoint in $pendingPaths) {
    $response = Invoke-Api $pendingToken $endpoint[0] "/tea-inspector$($endpoint[1])" $endpoint[2]
    Add-Check "Pending inspector denied $($endpoint[0]) $($endpoint[1])" `
        ($response.Status -eq 403) "HTTP $($response.Status); expected 403."
}

$script:checks | Format-Table -AutoSize
if ($script:checks.Result -contains 'FAIL') {
    throw 'One or more security checks failed or lacked a safe fixture; review the table above.'
}
