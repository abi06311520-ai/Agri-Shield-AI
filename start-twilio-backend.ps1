$ErrorActionPreference = "Stop"

$jdkRoot = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -Filter "jdk-25*" -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    Select-Object -First 1
$javaPath = if ($jdkRoot) { Join-Path $jdkRoot.FullName "bin\java.exe" } else { $null }
$mavenRoot = Get-ChildItem (Join-Path $env:USERPROFILE ".maven") -Directory -Filter "apache-maven-*" -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    Select-Object -First 1
$mavenPath = if ($mavenRoot) { Join-Path $mavenRoot.FullName "bin\mvn.cmd" } else { $null }
$jarPath = Join-Path $PSScriptRoot "target\Agrishield-backend-0.0.1-SNAPSHOT.jar"

if (-not $javaPath -or -not (Test-Path $javaPath)) {
    throw "JDK 25 was not found under C:\Program Files\Eclipse Adoptium."
}
if (-not $mavenPath -or -not (Test-Path $mavenPath)) {
    throw "Apache Maven was not found under $env:USERPROFILE\.maven."
}
if (-not (Test-Path $jarPath)) {
    throw "Backend JAR not found at $jarPath."
}
if (Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue) {
    throw "Port 8080 is already in use. Stop the currently running backend, then run this script again."
}

$env:JAVA_HOME = $jdkRoot.FullName
$env:PATH = "$(Join-Path $jdkRoot.FullName 'bin');$env:PATH"
& $mavenPath -f (Join-Path $PSScriptRoot "pom.xml") package
if ($LASTEXITCODE -ne 0) {
    throw "Backend build failed with exit code $LASTEXITCODE."
}

$accountSid = Read-Host "Twilio Account SID"
$secureToken = Read-Host "Twilio Auth Token (input is hidden)" -AsSecureString
$authToken = [System.Net.NetworkCredential]::new("", $secureToken).Password
$fromNumber = Read-Host "Voice-enabled Twilio number in E.164 format"
$publicBaseUrl = (Read-Host "Public HTTPS tunnel URL forwarding to localhost:8080").TrimEnd("/")

if ($accountSid -notmatch "^AC[0-9a-fA-F]{32}$") {
    throw "The Account SID format is invalid."
}
if ($authToken.Length -eq 0) {
    throw "The Auth Token cannot be empty."
}
if ($fromNumber -notmatch "^\+[1-9][0-9]{6,14}$") {
    throw "Enter the Twilio voice-enabled number in E.164 format, such as +14155550123."
}
$tunnelUri = $null
if (-not [Uri]::TryCreate($publicBaseUrl, [UriKind]::Absolute, [ref]$tunnelUri) -or $tunnelUri.Scheme -ne "https") {
    throw "The tunnel URL must be an absolute HTTPS URL."
}

$env:TWILIO_ACCOUNT_SID = $accountSid
$env:TWILIO_AUTH_TOKEN = $authToken
$env:TWILIO_FROM_NUMBER = $fromNumber
$env:TWILIO_PUBLIC_BASE_URL = $publicBaseUrl

try {
    Write-Host "Starting the backend with Java 25. This does not place a phone call."
    & $javaPath -jar $jarPath
    if ($LASTEXITCODE -ne 0) {
        throw "Backend exited with code $LASTEXITCODE."
    }
}
finally {
    Remove-Item Env:TWILIO_ACCOUNT_SID, Env:TWILIO_AUTH_TOKEN, Env:TWILIO_FROM_NUMBER, Env:TWILIO_PUBLIC_BASE_URL -ErrorAction SilentlyContinue
    $authToken = $null
    $secureToken.Dispose()
}
