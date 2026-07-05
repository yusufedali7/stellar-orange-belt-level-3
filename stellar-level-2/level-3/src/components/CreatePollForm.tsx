import { useState } from "react";
import type { RegistryTxState } from "../hooks/useRegistry";

interface CreatePollFormProps {
  isConnected: boolean;
  disabled: boolean;
  tx: RegistryTxState;
  onCreate: (question: string) => void;
  onResetTx: () => void;
}

export function CreatePollForm({
  isConnected,
  disabled,
  tx,
  onCreate,
  onResetTx,
}: CreatePollFormProps) {
  const [question, setQuestion] = useState("");
  const pending = ["building", "signing", "submitting"].includes(tx.status);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(question);
  };

  return (
    <form className="create-poll" onSubmit={handleSubmit}>
      <h3 className="create-poll__title">Yeni Anket (Registry)</h3>
      <p className="create-poll__hint">
        PollRegistry kontratı yeni bir Poll kontratı deploy eder (inter-contract).
      </p>
      <input
        className="create-poll__input"
        type="text"
        placeholder="Anket sorusu…"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        disabled={!isConnected || pending || disabled}
        maxLength={120}
      />
      <button
        type="submit"
        className="btn btn--primary btn--sm"
        disabled={!isConnected || !question.trim() || pending || disabled}
      >
        {pending ? "Oluşturuluyor…" : "Anket Oluştur"}
      </button>

      {tx.status === "success" && tx.hash && (
        <p className="create-poll__status create-poll__status--ok">
          ✅ Anket oluşturuldu · tx {tx.hash.slice(0, 8)}…
          <button type="button" className="create-poll__dismiss" onClick={onResetTx}>
            Kapat
          </button>
        </p>
      )}
      {tx.status === "error" && tx.error && (
        <p className="create-poll__status create-poll__status--err">
          {tx.error.message}
          <button type="button" className="create-poll__dismiss" onClick={onResetTx}>
            Kapat
          </button>
        </p>
      )}
    </form>
  );
}
