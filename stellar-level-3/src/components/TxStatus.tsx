import type { TxState } from "../hooks/usePoll";
import type { WalletErrorCode } from "../hooks/useWallet";

interface TxStatusProps {
  tx: TxState;
  onReset: () => void;
}

const STEP_LABELS: Record<string, string> = {
  building: "İşlem oluşturuluyor…",
  signing: "Cüzdan onayı bekleniyor…",
  submitting: "Ağa gönderiliyor…",
  success: "İşlem onaylandı!",
  error: "İşlem başarısız",
};

const ERROR_ICONS: Record<WalletErrorCode, string> = {
  WALLET_NOT_FOUND: "🔌",
  USER_REJECTED: "🚫",
  INSUFFICIENT_BALANCE: "💸",
  WRONG_NETWORK: "🌐",
  UNKNOWN: "⚠️",
};

export function TxStatus({ tx, onReset }: TxStatusProps) {
  if (tx.status === "idle") return null;

  const isPending = ["building", "signing", "submitting"].includes(tx.status);
  const isSuccess = tx.status === "success";
  const isError = tx.status === "error";

  return (
    <div className={`tx-status tx-status--${tx.status}`}>
      <div className="tx-status__header">
        {isPending && <span className="tx-status__spinner" />}
        {isSuccess && <span className="tx-status__icon">✅</span>}
        {isError && (
          <span className="tx-status__icon">
            {tx.error ? ERROR_ICONS[tx.error.code] : "❌"}
          </span>
        )}
        <span className="tx-status__label">{STEP_LABELS[tx.status]}</span>
      </div>

      {isSuccess && tx.hash && (
        <div className="tx-status__body">
          <p className="tx-status__hash-label">İşlem Hash</p>
          <code className="tx-status__hash">{tx.hash}</code>
          <a
            className="tx-status__link"
            href={tx.explorerUrl!}
            target="_blank"
            rel="noreferrer"
          >
            Stellar Explorer'da Görüntüle →
          </a>
        </div>
      )}

      {isError && tx.error && (
        <div className="tx-status__body">
          <p className="tx-status__error-msg">{tx.error.message}</p>
          <span className="tx-status__error-code">{tx.error.code}</span>
        </div>
      )}

      {(isSuccess || isError) && (
        <button className="tx-status__reset" onClick={onReset}>
          Kapat
        </button>
      )}
    </div>
  );
}
