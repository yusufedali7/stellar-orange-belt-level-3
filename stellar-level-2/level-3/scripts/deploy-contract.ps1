# StellarPoll — deploy poll + registry to testnet
# Usage: .\scripts\deploy-contract.ps1

$ErrorActionPreference = "Stop"
$KEY = if ($env:STELLAR_KEY) { $env:STELLAR_KEY } else { "deployer" }
$NETWORK = "testnet"

Write-Host "==> Building poll WASM..." -ForegroundColor Cyan
Push-Location contract/poll
cargo build --target wasm32-unknown-unknown --release
Pop-Location

Write-Host "==> Building registry WASM..." -ForegroundColor Cyan
Push-Location contract/registry
cargo build --target wasm32-unknown-unknown --release
Pop-Location

Write-Host "==> Upload poll WASM hash..." -ForegroundColor Cyan
$pollWasm = "contract/poll/target/wasm32-unknown-unknown/release/stellar_poll.wasm"
$hashOut = stellar contract upload --wasm $pollWasm --source $KEY --network $NETWORK
$pollHash = ($hashOut | Select-String -Pattern '[a-f0-9]{64}' -AllMatches).Matches[-1].Value
Write-Host "Poll WASM hash: $pollHash"

Write-Host "==> Deploy registry..." -ForegroundColor Cyan
$registryOut = stellar contract deploy `
  --wasm contract/registry/target/wasm32-unknown-unknown/release/poll_registry.wasm `
  --source $KEY --network $NETWORK
$registryId = ($registryOut | Select-String -Pattern 'C[A-Z0-9]{55}' -AllMatches).Matches[-1].Value
Write-Host "Registry ID: $registryId"

Write-Host "==> Init registry with poll WASM hash..." -ForegroundColor Cyan
$admin = (stellar keys address $KEY).Trim()
stellar contract invoke --id $registryId --source $KEY --network $NETWORK -- `
  init --admin $admin --poll_wasm_hash $pollHash

Write-Host "==> Create first poll via registry..." -ForegroundColor Cyan
$pollIdOut = stellar contract invoke --id $registryId --source $KEY --network $NETWORK -- `
  create_poll --creator $admin --question "Stellar mi yoksa Ethereum mu?"
$pollId = ($pollIdOut | Select-String -Pattern '\d+' -AllMatches).Matches[-1].Value

Write-Host "==> Fetch poll contract address..." -ForegroundColor Cyan
$pollAddr = (stellar contract invoke --id $registryId --source $KEY --network $NETWORK -- `
  get_poll_address --poll_id $pollId).Trim()

Write-Host ""
Write-Host "=== DEPLOY COMPLETE ===" -ForegroundColor Green
Write-Host "VITE_REGISTRY_CONTRACT_ID=$registryId"
Write-Host "VITE_CONTRACT_ID=$pollAddr"
Write-Host ""
Write-Host "Add these to .env and README, then redeploy frontend."
