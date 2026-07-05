import { useState } from "react";

interface Props {
  onSubmit: (title: string, description: string, goalXlm: string, deadline: number) => void;
  disabled: boolean;
  onClose: () => void;
}

export function CreateCampaignForm({ onSubmit, disabled, onClose }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState("30");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title || !description || !goal || !days) return;
    const deadline = Math.floor(Date.now() / 1000) + Number(days) * 86400;
    onSubmit(title, description, goal, deadline);
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal__header">
          <h2 className="modal__title">🚀 Yeni Kampanya Oluştur</h2>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>

        <form className="modal__form" onSubmit={handleSubmit}>
          <label className="field">
            <span className="field__label">Başlık</span>
            <input className="field__input" placeholder="Projenizin adı" value={title}
              onChange={e => setTitle(e.target.value)} required maxLength={60} />
          </label>

          <label className="field">
            <span className="field__label">Açıklama</span>
            <textarea className="field__input field__textarea" placeholder="Projenizi kısaca anlatın"
              value={description} onChange={e => setDescription(e.target.value)} required rows={3} maxLength={200} />
          </label>

          <label className="field">
            <span className="field__label">Hedef (XLM)</span>
            <input className="field__input" type="number" min="1" step="0.1" placeholder="100"
              value={goal} onChange={e => setGoal(e.target.value)} required />
          </label>

          <label className="field">
            <span className="field__label">Süre (gün)</span>
            <input className="field__input" type="number" min="1" max="90" value={days}
              onChange={e => setDays(e.target.value)} required />
          </label>

          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>İptal</button>
            <button type="submit" className="btn btn--primary" disabled={disabled}>
              {disabled ? "İşleniyor…" : "Kampanyayı Başlat"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
