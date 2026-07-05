# StellarPoll — Rise In Level 3 (Orange Belt)

**Project idea:** Live Poll extended with PollRegistry inter-contract architecture.

## Architecture

```
Frontend (React)
    ↓
PollRegistry ──deploy──▶ PollContract (per poll)
    ↓                        ↓
 create_poll              vote / get_results
    ↓                        ↓
              Soroban events (voted) → getEvents → UI sync
```

## Features

- **Inter-contract:** Registry stores poll WASM hash, deploys new poll contracts via `create_poll`
- **Event streaming:** Soroban RPC `getEvents` on `voted` topic
- **Multi-wallet:** StellarWalletsKit
- **Tests:** 4 Rust (poll) + 2 Rust (registry) + 3 Vitest frontend
- **CI/CD:** GitHub Actions — contract tests, frontend tests, build
- **Mobile responsive:** `@media` breakpoints at 768px / 480px

## Live Demo

`https://YOUR-DEMO-URL`

## Deployed Contracts (Testnet)

| Contract | ID |
|----------|-----|
| PollRegistry | `VITE_REGISTRY_CONTRACT_ID` |
| Sample Poll | `VITE_CONTRACT_ID` |

## Sample Transactions

- Create poll: `https://stellar.expert/explorer/testnet/tx/YOUR_TX_HASH`
- Vote: `https://stellar.expert/explorer/testnet/tx/YOUR_VOTE_TX_HASH`

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Deploy Contracts

```powershell
.\scripts\deploy-contract.ps1
# Copy VITE_REGISTRY_CONTRACT_ID and VITE_CONTRACT_ID to .env
```

## Run Tests

```bash
# Frontend (3 tests)
npm test

# Poll contract (4 tests)
cd contract/poll && cargo test

# Registry + inter-contract (2 tests)
cd contract && cd poll && cargo build --target wasm32-unknown-unknown --release
cd ../registry && cargo test
```

## Demo Video

`https://YOUR-LOOM-OR-YOUTUBE-LINK` (1–2 min)

## Screenshots (submission)

- `screenshots/mobile.png` — mobile layout
- `screenshots/ci.png` — GitHub Actions green
- `screenshots/tests.png` — test output (3+ passing)

## Submission Checklist

- [ ] Public GitHub repo
- [ ] 10+ meaningful commits
- [ ] Live demo URL
- [ ] Contract addresses + tx hashes in README
- [ ] Demo video link
- [ ] 3 screenshots

MIT License
