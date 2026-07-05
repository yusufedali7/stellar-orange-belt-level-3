/**
 * Multi-wallet hook — wraps StellarWalletsKit.
 *
 * Handles 3 explicit error types:
 *   WALLET_NOT_FOUND  – extension not installed
 *   USER_REJECTED     – user closed/denied the popup
 *   INSUFFICIENT_BALANCE – balance too low for the action
 */
import { useState, useEffect, useCallback } from "react";
import {
  StellarWalletsKit,
  Networks,
  KitEventType,
} from "@creit.tech/stellar-wallets-kit";
import { Horizon } from "@stellar/stellar-sdk";

// ── Error codes the UI can switch on ────────────────────────────────────────
export type WalletErrorCode =
  | "WALLET_NOT_FOUND"
  | "USER_REJECTED"
  | "INSUFFICIENT_BALANCE"
  | "WRONG_NETWORK"
  | "UNKNOWN";

export interface WalletError {
  code: WalletErrorCode;
  message: string;
}

// ── Horizon for balance checks ───────────────────────────────────────────────
const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");

function classifyError(err: unknown): WalletError {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as any).message)
        : String(err);

  const msgLower = msg.toLowerCase();

  if (
    msgLower.includes("not found") ||
    msgLower.includes("not installed") ||
    msgLower.includes("-4") ||
    (err as any)?.code === -4
  ) {
    return {
      code: "WALLET_NOT_FOUND",
      message:
        "Cüzdan eklentisi bulunamadı. Freighter veya başka bir uyumlu cüzdanı yükleyip sayfayı yenileyin.",
    };
  }

  if (
    msgLower.includes("rejected") ||
    msgLower.includes("denied") ||
    msgLower.includes("cancelled") ||
    msgLower.includes("cancel") ||
    msgLower.includes("user declined") ||
    msgLower.includes("-3") ||
    (err as any)?.code === -3
  ) {
    return {
      code: "USER_REJECTED",
      message: "İşlem reddedildi. Cüzdan onay ekranında 'Onayla' butonuna basın.",
    };
  }

  if (
    msgLower.includes("insufficient") ||
    msgLower.includes("underfunded") ||
    msgLower.includes("balance")
  ) {
    return {
      code: "INSUFFICIENT_BALANCE",
      message:
        "Yetersiz bakiye. İşlem için yeterli XLM bulunmuyor. Friendbot ile testnet bakiyenizi artırın.",
    };
  }

  return { code: "UNKNOWN", message: msg || "Bilinmeyen bir hata oluştu." };
}

// ── Hook ─────────────────────────────────────────────────────────────────────
export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<WalletError | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);

  // ── Fetch XLM balance ──────────────────────────────────────────────────────
  const fetchBalance = useCallback(async (addr: string) => {
    setBalanceLoading(true);
    try {
      const account = await horizon.loadAccount(addr);
      const native = account.balances.find((b: any) => b.asset_type === "native");
      setBalance(native ? Number(native.balance).toFixed(4) : "0.0000");
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setBalance("0 (Hesap Aktif Değil)");
      }
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  // ── Open wallet selection modal ────────────────────────────────────────────
  const openModal = useCallback(async () => {
    setConnecting(true);
    setWalletError(null);
    try {
      await StellarWalletsKit.authModal();

      // After the user picks a wallet the kit fires STATE_UPDATED —
      // wait for it, then pull the address.
      const addr = (await StellarWalletsKit.getAddress()).address;
      if (!addr) throw new Error("No address returned from wallet.");

      setAddress(addr);
      await fetchBalance(addr);
    } catch (err: unknown) {
      setWalletError(classifyError(err));
    } finally {
      setConnecting(false);
    }
  }, [fetchBalance]);

  // ── Disconnect ─────────────────────────────────────────────────────────────
  const disconnect = useCallback(async () => {
    await StellarWalletsKit.disconnect();
    setAddress(null);
    setBalance(null);
    setWalletError(null);
    setSelectedWalletId(null);
  }, []);

  // ── Sign a transaction XDR ─────────────────────────────────────────────────
  const signXdr = useCallback(
    async (xdr: string): Promise<string> => {
      try {
        const result = await StellarWalletsKit.signTransaction(xdr, {
          networkPassphrase: Networks.TESTNET,
          address: address ?? undefined,
        });
        return result.signedTxXdr;
      } catch (err: unknown) {
        throw classifyError(err);
      }
    },
    [address],
  );

  // ── Listen for kit events (wallet switch, disconnect) ──────────────────────
  useEffect(() => {
    const unsub = StellarWalletsKit.on(KitEventType.STATE_UPDATED, (event) => {
      const newAddr = event.payload.address;
      if (newAddr && newAddr !== address) {
        setAddress(newAddr);
        fetchBalance(newAddr);
      }
    });

    const unsubDisconnect = StellarWalletsKit.on(
      KitEventType.DISCONNECT,
      () => {
        setAddress(null);
        setBalance(null);
      },
    );

    return () => {
      unsub();
      unsubDisconnect();
    };
  }, [address, fetchBalance]);

  // ── Auto-refresh balance every 15s ────────────────────────────────────────
  useEffect(() => {
    if (!address) return;
    const interval = setInterval(() => fetchBalance(address), 15_000);
    return () => clearInterval(interval);
  }, [address, fetchBalance]);

  return {
    address,
    balance,
    walletError,
    connecting,
    balanceLoading,
    selectedWalletId,
    isConnected: !!address,
    openModal,
    disconnect,
    signXdr,
    refreshBalance: () => address && fetchBalance(address),
  };
}
