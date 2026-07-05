import type { ContractEvent } from "../lib/contract";

const EVENT_ICONS: Record<string, string> = {
  created: "🚀",
  contrib: "💎",
  goal: "🎯",
  withdraw: "💰",
  refund: "↩️",
};

const EVENT_LABELS: Record<string, string> = {
  created: "Yeni kampanya oluşturuldu",
  contrib: "Yeni katkı yapıldı",
  goal: "Hedef tuttu!",
  withdraw: "Fonlar çekildi",
  refund: "İade gerçekleşti",
};

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s önce`;
  if (s < 3600) return `${Math.floor(s / 60)}dk önce`;
  return `${Math.floor(s / 3600)}sa önce`;
}

export function EventFeed({ events }: { events: ContractEvent[] }) {
  if (events.length === 0) {
    return (
      <div className="event-feed event-feed--empty">
        <span className="event-feed__empty-icon">📡</span>
        <p>Kontrat olayları bekleniyor…</p>
      </div>
    );
  }

  return (
    <div className="event-feed">
      <div className="event-feed__header">
        <span className="event-feed__dot" />
        Canlı Akış
      </div>
      <ul className="event-feed__list">
        {events.map((e, i) => (
          <li key={i} className={`event-item event-item--${e.type}`}>
            <span className="event-item__icon">{EVENT_ICONS[e.type] ?? "📌"}</span>
            <div className="event-item__body">
              <span className="event-item__label">{EVENT_LABELS[e.type] ?? e.type}</span>
              <span className="event-item__meta">Kampanya #{e.campaignId} · {timeAgo(e.timestamp)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
