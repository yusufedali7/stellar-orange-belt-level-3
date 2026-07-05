# StellarPoll — Rise In Stellar Journey

Monorepo for **Level 2 (Yellow Belt)** and **Level 3 (Orange Belt)** submissions.

| Folder | Belt | Description |
|--------|------|-------------|
| [`level-2/`](./level-2/) | Yellow | Single poll contract, multi-wallet, Soroban event streaming |
| [`level-3/`](./level-3/) | Orange | PollRegistry + inter-contract deploy, tests, CI/CD |

**Project idea:** Live Poll (Canlı Anket)

## Quick Start

Each level is a standalone app:

```bash
cd level-2   # or level-3
npm install
cp .env.example .env
npm run dev
```

## Rise In Submission

Submit the **folder link** or repo root depending on platform instructions:

- **Level 2:** point reviewers to `level-2/README.md`
- **Level 3:** point reviewers to `level-3/README.md`

## After Clone — Your Steps

1. Deploy contracts (`.\scripts\deploy-contract.ps1` in each level)
2. Fill `.env` with contract IDs
3. Vote once → add tx hash to README
4. Add screenshots to `screenshots/`
5. Deploy frontend (Vercel/Netlify) → add demo URL
6. Level 3: record 1–2 min demo video

MIT License
