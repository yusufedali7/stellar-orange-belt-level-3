import { useState, useEffect, useCallback } from "react";
import {
  getAllCampaigns, buildCreateCampaign, buildContribute,
  buildWithdraw, buildRefund, submitTx, streamEvents,
  explorerTx, type Campaign, type ContractEvent,
} from "../lib/contract";
import type { WalletError } from "./useWallet";
import { classifyError } from "./useWallet";

export type TxStatus = "idle" | "building" | "signing" | "submitting" | "success" | "error";

export interface TxState {
  status: TxStatus;
  hash: string | null;
  error: WalletError | null;
  explorerUrl: string | null;
  action: string;
}

const IDLE: TxState = { status: "idle", hash: null, error: null, explorerUrl: null, action: "" };

export function useCampaigns(
  address: string | null,
  signXdr: (xdr: string) => Promise<string>,
) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(false);
  const [tx, setTx] = useState<TxState>(IDLE);
  const [events, setEvents] = useState<ContractEvent[]>([]);
  const [contractReady, setContractReady] = useState(true);

  const isPlaceholder = !import.meta.env.VITE_CONTRACT_ID ||
    import.meta.env.VITE_CONTRACT_ID === "PLACEHOLDER_CONTRACT_ID";

  // ── Load all campaigns ──────────────────────────────────────────────────
  const loadCampaigns = useCallback(async () => {
    if (!address || isPlaceholder) return;
    setLoading(true);
    try {
      const data = await getAllCampaigns(address);
      setCampaigns(data);
      setContractReady(true);
    } catch {
      setContractReady(false);
    } finally {
      setLoading(false);
    }
  }, [address, isPlaceholder]);

  // ── Generic tx runner ───────────────────────────────────────────────────
  const runTx = useCallback(async (action: string, build: () => Promise<string>) => {
    setTx({ status: "building", hash: null, error: null, explorerUrl: null, action });
    try {
      const unsigned = await build();
      setTx(p => ({ ...p, status: "signing" }));
      const signed = await signXdr(unsigned);
      setTx(p => ({ ...p, status: "submitting" }));
      const { hash } = await submitTx(signed);
      setTx({ status: "success", hash, error: null, explorerUrl: explorerTx(hash), action });
      setTimeout(loadCampaigns, 3000);
    } catch (err: unknown) {
      const walletErr = (err as WalletError)?.code
        ? (err as WalletError)
        : classifyError(err);
      setTx({ status: "error", hash: null, error: walletErr, explorerUrl: null, action });
    }
  }, [signXdr, loadCampaigns]);

  // ── Actions ─────────────────────────────────────────────────────────────
  const createCampaign = useCallback((
    title: string, description: string, goalXlm: string, deadline: number,
  ) => runTx("create", () => buildCreateCampaign(address!, title, description, goalXlm, deadline)), [address, runTx]);

  const contribute = useCallback((id: number, amountXlm: string) =>
    runTx("contribute", () => buildContribute(address!, id, amountXlm)), [address, runTx]);

  const withdraw = useCallback((id: number) =>
    runTx("withdraw", () => buildWithdraw(address!, id)), [address, runTx]);

  const refund = useCallback((id: number) =>
    runTx("refund", () => buildRefund(address!, id)), [address, runTx]);

  const resetTx = useCallback(() => setTx(IDLE), []);

  // ── Initial load ─────────────────────────────────────────────────────────
  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);

  // ── Real-time event streaming ─────────────────────────────────────────────
  useEffect(() => {
    if (isPlaceholder) return;
    const stop = streamEvents((e) => {
      setEvents((prev) => {
        if (prev.some((p) => p.id === e.id)) return prev;
        return [e, ...prev].slice(0, 20);
      });
      if (["contrib", "created", "goal"].includes(e.type)) {
        setTimeout(loadCampaigns, 2000);
      }
    });
    return stop;
  }, [isPlaceholder, loadCampaigns]);

  return {
    campaigns, loading, tx, events, contractReady, isPlaceholder,
    createCampaign, contribute, withdraw, refund, resetTx, refresh: loadCampaigns,
  };
}
