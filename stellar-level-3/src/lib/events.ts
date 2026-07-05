/**
 * Soroban contract event streaming via RPC getEvents.
 */
import { rpc } from "@stellar/stellar-sdk";
import { RPC_URL } from "./contract";

const rpcServer = new rpc.Server(RPC_URL, { allowHttp: false });

export interface VoteEvent {
  ledger: number;
  txHash: string;
  contractId: string;
}

export async function fetchLatestLedger(): Promise<number> {
  const health = await rpcServer.getLatestLedger();
  return health.sequence;
}

/**
 * Poll for new "voted" contract events since `startLedger`.
 * Returns events found and the ledger cursor for the next poll.
 */
export async function fetchVoteEventsSince(
  contractId: string,
  startLedger: number,
): Promise<{ events: VoteEvent[]; nextLedger: number }> {
  const endLedger = await fetchLatestLedger();
  if (endLedger < startLedger) {
    return { events: [], nextLedger: startLedger };
  }

  const response = await rpcServer.getEvents({
    startLedger,
    endLedger,
    filters: [
      {
        type: "contract",
        contractIds: [contractId],
        topics: [["voted"]],
      },
    ],
  });

  const events: VoteEvent[] = response.events.map((ev) => ({
    ledger: ev.ledger,
    txHash: ev.txHash,
    contractId: ev.contractId,
  }));

  const nextLedger =
    events.length > 0
      ? Math.max(...events.map((e) => e.ledger)) + 1
      : endLedger + 1;

  return { events, nextLedger };
}

export function createVoteEventPoller(
  contractId: string,
  onVote: (event: VoteEvent) => void,
  intervalMs = 4_000,
): () => void {
  let cursor = 0;
  let active = true;

  const tick = async () => {
    if (!active || !contractId) return;
    try {
      if (cursor === 0) {
        cursor = Math.max(0, (await fetchLatestLedger()) - 100);
      }
      const { events, nextLedger } = await fetchVoteEventsSince(
        contractId,
        cursor,
      );
      cursor = nextLedger;
      for (const ev of events) onVote(ev);
    } catch {
      // RPC hiccup — keep polling
    }
  };

  void tick();
  const id = setInterval(() => void tick(), intervalMs);
  return () => {
    active = false;
    clearInterval(id);
  };
}
