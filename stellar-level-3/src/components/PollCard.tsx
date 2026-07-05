import type { PollResults } from "../lib/contract";
import type { TxState } from "../hooks/usePoll";

interface PollCardProps {
  results: PollResults | null;
  hasVoted: boolean;
  loading: boolean;
  tx: TxState;
  isConnected: boolean;
  isPlaceholder: boolean;
  contractReady: boolean;
  onVote: (option: 0 | 1) => void;
}

const OPTIONS = [
  { id: 0 as const, label: "Seçenek A 🅰️", color: "#6e7bff" },
  { id: 1 as const, label: "Seçenek B 🅱️", color: "#ff7eb3" },
];

const isPending = (tx: TxState) =>
  ["building", "signing", "submitting"].includes(tx.status);

export function PollCard({
  results,
  hasVoted,
  loading,
  tx,
  isConnected,
  isPlaceholder,
  contractReady,
  onVote,
}: PollCardProps) {
  const voting = isPending(tx);

  if (isPlaceholder) {
    return (
      <div className="poll-card poll-card--placeholder">
        <div className="poll-card__icon">🔧</div>
        <h3 className="poll-card__title">Kontrat Kurulumu Gerekli</h3>
        <p className="poll-card__hint">
          Soroban kontratını deploy etmek için aşağıdaki README adımlarını takip edin,
          ardından <code>VITE_CONTRACT_ID</code> env değişkenini güncelleyin.
        </p>
      </div>
    );
  }

  if (!contractReady) {
    return (
      <div className="poll-card poll-card--error">
        <div className="poll-card__icon">⚠️</div>
        <h3 className="poll-card__title">Kontrата Bağlanılamıyor</h3>
        <p className="poll-card__hint">
          Kontrat ID'nizi kontrol edin ve hesabınızın testnet'te aktif olduğundan
          emin olun.
        </p>
      </div>
    );
  }

  return (
    <div className="poll-card">
      {/* Question */}
      <div className="poll-card__question-wrap">
        <span className="poll-card__eyebrow">Canlı Anket</span>
        <h2 className="poll-card__question">
          {loading && !results ? "Yükleniyor…" : (results?.question ?? "—")}
        </h2>
        {results && (
          <p className="poll-card__meta">
            Toplam {results.total} oy · Otomatik güncellenir
          </p>
        )}
      </div>

      {/* Results bars */}
      {results && (
        <div className="poll-card__bars">
          {OPTIONS.map((opt) => {
            const votes = opt.id === 0 ? results.votesA : results.votesB;
            const pct = opt.id === 0 ? results.percentA : results.percentB;
            return (
              <div key={opt.id} className="poll-bar">
                <div className="poll-bar__header">
                  <span className="poll-bar__label">{opt.label}</span>
                  <span className="poll-bar__count">
                    {votes} oy ({pct}%)
                  </span>
                </div>
                <div className="poll-bar__track">
                  <div
                    className="poll-bar__fill"
                    style={{
                      width: `${pct}%`,
                      background: opt.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Vote buttons */}
      <div className="poll-card__actions">
        {!isConnected ? (
          <p className="poll-card__hint">
            Oy kullanmak için cüzdanınızı bağlayın.
          </p>
        ) : hasVoted ? (
          <div className="poll-card__voted-badge">
            ✅ Bu cüzdanla zaten oy kullandınız
          </div>
        ) : (
          OPTIONS.map((opt) => (
            <button
              key={opt.id}
              className="btn btn--vote"
              style={{ "--vote-color": opt.color } as React.CSSProperties}
              onClick={() => onVote(opt.id)}
              disabled={voting}
            >
              {voting ? "İşleniyor…" : `${opt.label} için Oy Ver`}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
