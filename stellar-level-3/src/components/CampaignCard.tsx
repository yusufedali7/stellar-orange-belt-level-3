import { progressPercent, stroopsToXlm, isExpired } from "../lib/contract";
import type { Campaign } from "../lib/contract";
import type { TxState } from "../hooks/useCampaigns";

interface Props {
  campaign: Campaign;
  userAddress: string | null;
  tx: TxState;
  onContribute: (id: number, amount: string) => void;
  onWithdraw: (id: number) => void;
  onRefund: (id: number) => void;
}

export function CampaignCard({ campaign, userAddress, tx, onContribute, onWithdraw, onRefund }: Props) {
  const expired = isExpired(campaign.deadline);
  const pct = progressPercent(campaign.raised, campaign.goal);
  const goalReached = campaign.raised >= campaign.goal;
  const isCreator = userAddress === campaign.creator;
  const isBusy = tx.status !== "idle";
  const deadlineDate = new Date(campaign.deadline * 1000).toLocaleDateString("tr-TR");

  function handleContribute() {
    const amount = prompt("Katkı miktarı (XLM):", "10");
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) return;
    onContribute(campaign.id, amount);
  }

  return (
    <article className="campaign-card">
      <div className="campaign-card__header">
        <div className="campaign-card__id">#{campaign.id}</div>
        <span className={`campaign-status ${expired ? "campaign-status--expired" : goalReached ? "campaign-status--success" : "campaign-status--active"}`}>
          {expired ? "Sona Erdi" : goalReached ? "Hedef Tuttu" : "Aktif"}
        </span>
      </div>

      <h3 className="campaign-card__title">{campaign.title}</h3>
      <p className="campaign-card__desc">{campaign.description}</p>

      {/* Progress bar */}
      <div className="campaign-card__progress">
        <div className="progress-bar">
          <div className="progress-bar__fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="progress-bar__labels">
          <span className="progress-bar__raised">
            {stroopsToXlm(campaign.raised)} XLM toplandı
          </span>
          <span className="progress-bar__pct">{pct}%</span>
        </div>
      </div>

      {/* Stats */}
      <div className="campaign-card__stats">
        <div className="stat">
          <span className="stat__label">Hedef</span>
          <span className="stat__value">{stroopsToXlm(campaign.goal)} XLM</span>
        </div>
        <div className="stat">
          <span className="stat__label">Son tarih</span>
          <span className="stat__value">{deadlineDate}</span>
        </div>
      </div>

      {/* Actions */}
      {userAddress && !campaign.withdrawn && (
        <div className="campaign-card__actions">
          {!expired && !goalReached && (
            <button className="btn btn--contribute" onClick={handleContribute} disabled={isBusy}>
              💎 Katkıda Bulun
            </button>
          )}
          {isCreator && goalReached && !campaign.withdrawn && (
            <button className="btn btn--withdraw" onClick={() => onWithdraw(campaign.id)} disabled={isBusy}>
              💰 Fonları Çek
            </button>
          )}
          {expired && !goalReached && (
            <button className="btn btn--refund" onClick={() => onRefund(campaign.id)} disabled={isBusy}>
              ↩️ İade Al
            </button>
          )}
        </div>
      )}

      {campaign.withdrawn && (
        <div className="campaign-card__closed">✅ Fonlar çekildi</div>
      )}
    </article>
  );
}
