/**
 * Poll hook — vote transactions, live results, Soroban event streaming.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchPollResults,
  fetchHasVoted,
  buildVoteTx,
  submitVoteTx,
  explorerTxUrl,
  isPollConfigured,
  type PollResults,
} from "../lib/contract";
import { createVoteEventPoller } from "../lib/events";
import type { WalletError } from "./useWallet";

export type TxStatus =
  | "idle"
  | "building"
  | "signing"
  | "submitting"
  | "success"
  | "error";

export interface TxState {
  status: TxStatus;
  hash: string | null;
  error: WalletError | null;
  explorerUrl: string | null;
}

const IDLE_TX: TxState = {
  status: "idle",
  hash: null,
  error: null,
  explorerUrl: null,
};

export function usePoll(
  address: string | null,
  signXdr: (xdr: string) => Promise<string>,
  pollContractId: string,
) {
  const [results, setResults] = useState<PollResults | null>(null);
  const [hasVoted, setHasVoted] = useState<boolean>(false);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [tx, setTx] = useState<TxState>(IDLE_TX);
  const [contractReady, setContractReady] = useState(true);
  const [liveUpdates, setLiveUpdates] = useState(0);
  const pollRef = useRef(pollContractId);

  pollRef.current = pollContractId;

  const configured = isPollConfigured(pollContractId);

  const loadResults = useCallback(async () => {
    if (!address || !configured) return;
    setResultsLoading(true);
    try {
      const [res, voted] = await Promise.all([
        fetchPollResults(address, pollContractId),
        fetchHasVoted(address, address, pollContractId),
      ]);
      setResults(res);
      setHasVoted(voted);
      setContractReady(true);
    } catch {
      setContractReady(false);
    } finally {
      setResultsLoading(false);
    }
  }, [address, pollContractId, configured]);

  const vote = useCallback(
    async (option: 0 | 1) => {
      if (!address || !configured) return;
      setTx({ status: "building", hash: null, error: null, explorerUrl: null });

      try {
        const unsignedXdr = await buildVoteTx(address, option, pollContractId);
        setTx((p) => ({ ...p, status: "signing" }));
        const signedXdr = await signXdr(unsignedXdr);
        setTx((p) => ({ ...p, status: "submitting" }));
        const { hash } = await submitVoteTx(signedXdr);

        setTx({
          status: "success",
          hash,
          error: null,
          explorerUrl: explorerTxUrl(hash),
        });

        setTimeout(() => loadResults(), 1500);
      } catch (err: unknown) {
        let walletErr: WalletError;

        if ((err as WalletError)?.code) {
          walletErr = err as WalletError;
        } else if (err instanceof Error) {
          if (err.message === "ALREADY_VOTED") {
            walletErr = {
              code: "USER_REJECTED",
              message: "Bu cüzdan ile zaten oy kullandınız.",
            };
          } else if (
            err.message.toLowerCase().includes("reject") ||
            err.message.toLowerCase().includes("denied")
          ) {
            walletErr = {
              code: "USER_REJECTED",
              message:
                "İşlem reddedildi. Cüzdan onay ekranında 'Onayla' butonuna basın.",
            };
          } else {
            walletErr = { code: "UNKNOWN", message: err.message };
          }
        } else {
          walletErr = {
            code: "UNKNOWN",
            message: "Beklenmeyen bir hata oluştu.",
          };
        }

        setTx({
          status: "error",
          hash: null,
          error: walletErr,
          explorerUrl: null,
        });
      }
    },
    [address, signXdr, loadResults, pollContractId, configured],
  );

  const resetTx = useCallback(() => setTx(IDLE_TX), []);

  // Initial load + fallback polling every 30s
  useEffect(() => {
    void loadResults();
    if (!address || !configured) return;
    const interval = setInterval(() => void loadResults(), 30_000);
    return () => clearInterval(interval);
  }, [loadResults, address, configured]);

  // Soroban event streaming — refresh on "voted" events
  useEffect(() => {
    if (!configured || !pollContractId) return;

    const stop = createVoteEventPoller(pollContractId, () => {
      setLiveUpdates((n) => n + 1);
      if (pollRef.current === pollContractId && address) {
        void loadResults();
      }
    });

    return stop;
  }, [pollContractId, configured, address, loadResults]);

  return {
    results,
    hasVoted,
    resultsLoading,
    tx,
    contractReady,
    configured,
    liveUpdates,
    vote,
    resetTx,
    refresh: loadResults,
  };
}
