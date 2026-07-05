import { StellarWalletsKit, Networks } from "@creit.tech/stellar-wallets-kit";
import { useWallet } from "./hooks/useWallet";
import { useRegistry } from "./hooks/useRegistry";
import { usePoll } from "./hooks/usePoll";
import { PollCard } from "./components/PollCard";
import { PollList } from "./components/PollList";
import { CreatePollForm } from "./components/CreatePollForm";
import { TxStatus } from "./components/TxStatus";
import { REGISTRY_ID } from "./lib/registry";
import { explorerContractUrl } from "./lib/contract";
import "./App.css";

StellarWalletsKit.init({
  modules: [],
  network: Networks.TESTNET,
});

function shorten(addr: string) {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

const ERROR_BG: Record<string, string> = {
  WALLET_NOT_FOUND: "#ff7a7a22",
  USER_REJECTED: "#ff7a7a22",
  INSUFFICIENT_BALANCE: "#ffb45422",
  WRONG_NETWORK: "#ffb45422",
  UNKNOWN: "#ff7a7a22",
};

export default function App() {
  const wallet = useWallet();
  const registry = useRegistry(wallet.address, wallet.signXdr);
  const poll = usePoll(
    wallet.address,
    wallet.signXdr,
    registry.selectedPollAddress,
  );

  return (
    <div className="app">
      <div className="stars" aria-hidden="true" />

      <header className="header">
        <div className="header__brand">
          <span className="header__logo">🗳️</span>
          <span className="header__name">StellarPoll</span>
          <span className="header__badge">LEVEL 3</span>
        </div>

        <div className="header__wallet">
          {wallet.isConnected ? (
            <div className="wallet-info">
              <span className="wallet-info__dot" />
              <span className="wallet-info__addr" title={wallet.address!}>
                {shorten(wallet.address!)}
              </span>
              <span className="wallet-info__balance">
                {wallet.balanceLoading ? "…" : `${wallet.balance} XLM`}
              </span>
              <button className="btn btn--ghost btn--sm" onClick={wallet.disconnect}>
                Çıkış
              </button>
            </div>
          ) : (
            <button
              className="btn btn--primary"
              onClick={wallet.openModal}
              disabled={wallet.connecting}
            >
              {wallet.connecting ? "Bağlanıyor…" : "🔗 Cüzdan Bağla"}
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {wallet.walletError && (
          <div
            className="error-banner"
            style={{ background: ERROR_BG[wallet.walletError.code] }}
          >
            <strong>{wallet.walletError.code}</strong>
            <span>{wallet.walletError.message}</span>
          </div>
        )}

        <section className="hero">
          <h1 className="hero__title">
            Production-Ready
            <br />
            <span className="gradient-text">Poll Registry</span>
          </h1>
          <p className="hero__sub">
            PollRegistry + PollContract inter-contract architecture with Soroban
            event streaming, tests, and CI/CD.
          </p>
        </section>

        <div className="layout-grid">
          <aside className="sidebar">
            <CreatePollForm
              isConnected={wallet.isConnected}
              disabled={!registry.configured}
              tx={registry.tx}
              onCreate={registry.createPoll}
              onResetTx={registry.resetTx}
            />
            <PollList
              polls={registry.polls}
              loading={registry.loading}
              selectedId={registry.selectedPollId}
              onSelect={registry.setSelectedPollId}
            />
          </aside>

          <div className="poll-wrap">
            <PollCard
              results={poll.results}
              hasVoted={poll.hasVoted}
              loading={poll.resultsLoading}
              tx={poll.tx}
              isConnected={wallet.isConnected}
              isPlaceholder={!registry.configured || !registry.selectedPollAddress}
              contractReady={poll.contractReady}
              onVote={poll.vote}
            />
            <TxStatus tx={poll.tx} onReset={poll.resetTx} />
          </div>
        </div>

        <div className="features">
          {[
            { icon: "🔗", title: "Inter-Contract", desc: "Registry deploys poll contracts via WASM hash" },
            { icon: "⚡", title: "Event Stream", desc: `Soroban getEvents${poll.liveUpdates > 0 ? ` · ${poll.liveUpdates} syncs` : ""}` },
            { icon: "🧪", title: "Tested", desc: "Rust + Vitest unit tests in CI" },
            { icon: "📱", title: "Responsive", desc: "Mobile-first layout" },
          ].map((f) => (
            <div className="feature-card" key={f.title}>
              <span className="feature-card__icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>

        {registry.configured && (
          <div className="contract-info">
            <span className="contract-info__label">Registry:</span>
            <a
              className="contract-info__id"
              href={explorerContractUrl(REGISTRY_ID)}
              target="_blank"
              rel="noreferrer"
            >
              {REGISTRY_ID}
            </a>
            {registry.selectedPollAddress && (
              <>
                <span className="contract-info__label">Poll:</span>
                <a
                  className="contract-info__id"
                  href={explorerContractUrl(registry.selectedPollAddress)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {registry.selectedPollAddress}
                </a>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
