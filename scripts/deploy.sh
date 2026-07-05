#!/bin/bash

# StarFund — Contract Deployment Script
# Prerequisites:
#   - stellar-cli installed (https://soroban.stellar.org/docs/getting-started/setup)
#   - Rust + wasm32-unknown-unknown target installed

set -e

echo "🔨 Building contract..."
cd contract
cargo build --target wasm32-unknown-unknown --release
cd ..

WASM_PATH="contract/target/wasm32-unknown-unknown/release/starfund.wasm"

echo ""
echo "📦 Deploying to Stellar Testnet..."
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM_PATH" \
  --source alice \
  --network testnet)

echo ""
echo "✅ Contract deployed!"
echo "   Contract ID: $CONTRACT_ID"

echo ""
echo "🔧 Initializing contract..."

# Get the admin address (alice's public key)
ADMIN=$(stellar keys address alice)

# XLM SAC address on testnet
TOKEN_ADDRESS="CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"

stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source alice \
  --network testnet \
  -- \
  init \
  --admin "$ADMIN" \
  --token_address "$TOKEN_ADDRESS"

echo ""
echo "✅ Contract initialized!"
echo ""
echo "📋 Add to your .env file:"
echo "   VITE_CONTRACT_ID=$CONTRACT_ID"
echo "   VITE_TOKEN_ADDRESS=$TOKEN_ADDRESS"
