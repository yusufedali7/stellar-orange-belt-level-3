/**
 * PollRegistry hook — list polls, create new polls via inter-contract deploy.
 */
import { useState, useEffect, useCallback } from "react";
import {
  fetchAllPolls,
  buildCreatePollTx,
  submitSignedTx,
  isRegistryConfigured,
  type PollSummary,
} from "../lib/registry";
import type { WalletError } from "./useWallet";

export type RegistryTxStatus =
  | "idle"
  | "building"
  | "signing"
  | "submitting"
  | "success"
  | "error";

export interface RegistryTxState {
  status: RegistryTxStatus;
  hash: string | null;
  error: WalletError | null;
}

const IDLE: RegistryTxState = { status: "idle", hash: null, error: null };

export function useRegistry(
  address: string | null,
  signXdr: (xdr: string) => Promise<string>,
) {
  const [polls, setPolls] = useState<PollSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPollId, setSelectedPollId] = useState<number | null>(null);
  const [tx, setTx] = useState<RegistryTxState>(IDLE);
  const configured = isRegistryConfigured();

  const selectedPoll = polls.find((p) => p.id === selectedPollId) ?? polls[0] ?? null;

  const loadPolls = useCallback(async () => {
    if (!address || !configured) return;
    setLoading(true);
    try {
      const list = await fetchAllPolls(address);
      setPolls(list);
      setSelectedPollId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch {
      setPolls([]);
    } finally {
      setLoading(false);
    }
  }, [address, configured]);

  const createPoll = useCallback(
    async (question: string) => {
      if (!address || !configured || !question.trim()) return;
      setTx({ status: "building", hash: null, error: null });

      try {
        const unsigned = await buildCreatePollTx(address, question.trim());
        setTx((p) => ({ ...p, status: "signing" }));
        const signed = await signXdr(unsigned);
        setTx((p) => ({ ...p, status: "submitting" }));
        const { hash } = await submitSignedTx(signed);
        setTx({ status: "success", hash, error: null });
        await loadPolls();
      } catch (err: unknown) {
        const walletErr =
          (err as WalletError)?.code
            ? (err as WalletError)
            : {
                code: "UNKNOWN" as const,
                message: err instanceof Error ? err.message : "Create poll failed",
              };
        setTx({ status: "error", hash: null, error: walletErr });
      }
    },
    [address, configured, signXdr, loadPolls],
  );

  const resetTx = useCallback(() => setTx(IDLE), []);

  useEffect(() => {
    void loadPolls();
  }, [loadPolls]);

  return {
    polls,
    loading,
    configured,
    selectedPoll,
    selectedPollId: selectedPoll?.id ?? null,
    selectedPollAddress: selectedPoll?.address ?? "",
    setSelectedPollId,
    createPoll,
    tx,
    resetTx,
    refresh: loadPolls,
  };
}
