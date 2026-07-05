import type { PollSummary } from "../lib/registry";

interface PollListProps {
  polls: PollSummary[];
  loading: boolean;
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function PollList({ polls, loading, selectedId, onSelect }: PollListProps) {
  if (loading && polls.length === 0) {
    return <p className="poll-list__empty">Anketler yükleniyor…</p>;
  }

  if (polls.length === 0) {
    return (
      <p className="poll-list__empty">
        Henüz anket yok. Bağlı cüzdan ile yeni anket oluşturun.
      </p>
    );
  }

  return (
    <ul className="poll-list">
      {polls.map((poll) => (
        <li key={poll.id}>
          <button
            type="button"
            className={`poll-list__item${selectedId === poll.id ? " poll-list__item--active" : ""}`}
            onClick={() => onSelect(poll.id)}
          >
            <span className="poll-list__id">#{poll.id}</span>
            <span className="poll-list__q">{poll.question}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
