import { StellarWalletsKit, Networks } from "@creit.tech/stellar-wallets-kit";
import { useWallet } from "./hooks/useWallet";
import { usePoll } from "./hooks/usePoll";
import { PollCard } from "./components/PollCard";
import { TxStatus } from "./components/TxStatus";
import { CONTRACT_ID, explorerContractUrl } from "./lib/contract";
import "./App.css";

// ── Init StellarWalletsKit once at module level ──────────────────────────────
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
  const poll = usePoll(wallet.address, wallet.signXdr, CONTRACT_ID);

  return (
    <div className="app">
      <div className="stars" aria-hidden="true" />

      <header className="header">
        <div className="header__brand">
          <span className="header__logo">🗳️</span>
          <span className="header__name">StellarPoll</span>
          <span className="header__badge">TESTNET</span>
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
            Canlı Blockchain
            <br />
            <span className="gradient-text">Oylama Sistemi</span>
          </h1>
          <p className="hero__sub">
            Soroban akıllı kontratı üzerinde çalışan, gerçek zamanlı sonuçların
            anında güncellendiği merkeziyetsiz anket.
          </p>
        </section>

        <div className="poll-wrap">
          <PollCard
            results={poll.results}
            hasVoted={poll.hasVoted}
            loading={poll.resultsLoading}
            tx={poll.tx}
            isConnected={wallet.isConnected}
            isPlaceholder={!poll.configured}
            contractReady={poll.contractReady}
            onVote={poll.vote}
          />
          <TxStatus tx={poll.tx} onReset={poll.resetTx} />
        </div>

        <div className="features">
          {[
            { icon: "🔗", title: "Çoklu Cüzdan", desc: "Freighter, xBull, LOBSTR ve daha fazlası" },
            { icon: "⛓️", title: "Soroban Kontrat", desc: "Oy verileri doğrudan blockchain'de saklanır" },
            { icon: "⚡", title: "Gerçek Zamanlı", desc: `Soroban event dinleme${poll.liveUpdates > 0 ? ` · ${poll.liveUpdates} güncelleme` : ""}` },
            { icon: "🛡️", title: "Tek Oy", desc: "Her cüzdan adresi yalnızca bir kez oy kullanabilir" },
          ].map((f) => (
            <div className="feature-card" key={f.title}>
              <span className="feature-card__icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>

        {poll.configured && (
          <div className="contract-info">
            <span className="contract-info__label">📋 Kontrat ID:</span>
            <a
              className="contract-info__id"
              href={explorerContractUrl(CONTRACT_ID)}
              target="_blank"
              rel="noreferrer"
            >
              {CONTRACT_ID}
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
