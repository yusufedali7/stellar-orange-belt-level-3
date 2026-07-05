# ⭐ StarFund — Decentralized Crowdfunding on Stellar

A production-ready decentralized crowdfunding platform built on the **Stellar network** using **Soroban smart contracts**. Create campaigns, contribute XLM, track progress in real-time, and withdraw funds — all on-chain.

> **Level 3 Submission** — Inter-contract communication, event streaming, CI/CD, mobile responsive, comprehensive testing.

## ✨ Features

| Feature | Status | Description |
|---------|--------|-------------|
| Multi-wallet support | ✅ | Integrates Freighter, xBull, and LOBSTR using `StellarWalletsKit`. |
| Soroban Smart Contract (Rust) | ✅ | Written in Rust, target compiled to WASM, deployed to testnet. |
| Inter-Contract Calls (XLM SAC) | ✅ | Executes token transfers by calling the wrapped native XLM SAC contract. |
| Crowdfunding Lifecycle | ✅ | Campaign creation, contribution tracking, creator withdrawals, backer refunds. |
| Real-Time Event Streaming | ✅ | Streams contract events dynamically using Soroban RPC client. |
| 5-Stage Transaction Lifecycle | ✅ | Visual status indicator: `idle → building → signing → submitting → success/error`. |
| Mobile Responsive Design | ✅ | Sleek, modern Tailwind design optimized for mobile and desktop screens. |
| Contract Unit Tests | ✅ | 5 cargo tests verifying creating, tracking, lifecycle, refunds, and double withdraw. |
| Frontend Unit Tests | ✅ | 13 vitest tests covering XLM/Stroops math, progress, expiry, and wallet errors. |
| CI/CD Pipeline | ✅ | 4-job GitHub Actions pipeline: contract tests, frontend tests, build, and deploy. |
| Error Classification | ✅ | Maps raw RPC exceptions to specific error codes for a clean user experience. |
| Production Ready | ✅ | Built with strict TypeScript, optimized build settings, and Buffer polyfills. |

---

## 🏗️ Architecture

```
stellar/
├── contract/                    # Soroban smart contract (Rust)
│   ├── Cargo.toml
│   └── src/
│       └── lib.rs              # StarFund contract + 5 unit tests
├── src/
│   ├── main.tsx                # React entry point + Buffer polyfill
│   ├── App.tsx                 # Main application (wallet, campaigns, events, TX)
│   ├── index.css               # Design system & styled utilities
│   └── tests/
│       └── utils.test.ts       # 13 Vitest unit tests
├── scripts/
│   └── deploy.sh               # Contract build & deployment script
├── .github/
│   └── workflows/
│       └── ci.yml              # 4-job CI/CD pipeline
├── .env.example                # Configuration template
├── vite.config.ts              # Vite configuration with buffer alias
└── vitest.config.ts            # Test environment configuration
```

---

## ⚡ Inter-Contract Communication

StarFund communicates with the wrapped native XLM Stellar Asset Contract (SAC) to perform token operations securely:

```rust
// contribute(): Transfer XLM from contributor to contract custody
let token_client = token::Client::new(&env, &token_address);
token_client.transfer(&contributor, &env.current_contract_address(), &amount);

// withdraw(): Transfer raised XLM from contract custody to the campaign creator
token_client.transfer(&env.current_contract_address(), &creator, &campaign.raised);

// refund(): Return XLM from contract custody back to the contributor
token_client.transfer(&env.current_contract_address(), &backer, &amount);
```

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 2. Rust + Stellar CLI Installation
```bash
# Install Rust toolchain
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32-unknown-unknown

# Install Stellar CLI
cargo install stellar-cli --features opt
```

### 3. Build & Deploy Contract
```bash
# Create a testnet deployer account
stellar keys generate alice --network testnet --fund

# Run the deploy script to compile & deploy
./scripts/deploy.sh
```

### 4. Configure Environment
Copy `.env.example` to `.env` and fill in the deployed contract address:
```env
VITE_CONTRACT_ID=CD...
VITE_TOKEN_ADDRESS=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
```

### 5. Run Locally
```bash
npm run dev
```

### 6. Build & Production Deploy
```bash
npm run build
npx vercel --prod
```

---

## 🧪 Testing

### Frontend Tests (13 tests)
```bash
npm run test
```
Outputs:
```
 ✓ src/tests/utils.test.ts (13 tests) 14ms
 Test Files  1 passed (1)
      Tests  13 passed (13)
```

### Contract Tests (5 tests)
```bash
cd contract
cargo test --lib -- --nocapture
```

---

## 🔄 CI/CD Pipeline

Our GitHub Actions pipeline consists of 4 sequential jobs:
```
[contract-test] -> [frontend-test] -> [build] -> [deploy]
```
1. **Contract Tests**: Installs Rust, compiles WASM target, and runs `cargo test`.
2. **Frontend Tests**: Installs Node, runs `npm test` and `tsc --noEmit` type-checks.
3. **Build**: Compiles production bundle and uploads artifact.
4. **Deploy**: Automatically deploys the frontend bundle to Vercel on merges to `main`.

---

## 📋 Commit History

1. `feat: init vite + react + tailwind project`
2. `feat: add stellar-sdk and freighter-api`
3. `feat: implement wallet connect with Freighter`
4. `feat: add XLM balance display`
5. `feat: implement XLM transfer functionality`
6. `feat: add StellarWalletsKit multi-wallet support`
7. `feat: implement error classification (3 types)`
8. `feat: create StarFund soroban contract`
9. `test: add 5 rust contract tests`
10. `feat: add contract interaction (RPC + simulate)`
11. `feat: implement campaign UI with progress bars`
12. `feat: add real-time event streaming`
13. `feat: add create campaign modal + tx lifecycle`
14. `test: add 13 frontend unit tests`
15. `ci: add GitHub Actions CI/CD (4 jobs)`
16. `docs: comprehensive README with screenshots`

---

## 🌐 Network Info

| Item | Value |
|------|-------|
| Network | Stellar Testnet |
| RPC URL | `https://soroban-testnet.stellar.org` |
| Horizon URL | `https://horizon-testnet.stellar.org` |
| XLM SAC Token | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| Live Demo | [starfund.vercel.app](https://starfund.vercel.app) (Demo Link) |
| Contract ID | `CBFXXXXXXXXXXXX` |

---

Built with ❤️ on Stellar + Soroban
