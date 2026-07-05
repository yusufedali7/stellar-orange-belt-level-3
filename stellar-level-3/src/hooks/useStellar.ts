import { useState, useEffect } from 'react';
import {
  isConnected,
  signTransaction,
  requestAccess,
} from '@stellar/freighter-api';
import {
  Horizon,
  TransactionBuilder,
  Networks,
  Asset,
  Operation,
  BASE_FEE,
} from '@stellar/stellar-sdk';

// Stellar Testnet Horizon Sunucusu
const HORIZON_SERVER_URL = "https://horizon-testnet.stellar.org";
const server = new Horizon.Server(HORIZON_SERVER_URL);

const formatXlmAmount = (amount: string) =>
  Number(amount).toFixed(7).replace(/\.?0+$/, '');

type HorizonErrorResponse = {
  detail?: string;
  extras?: {
    result_codes?: {
      transaction?: string;
      operations?: string[];
    };
  };
};

const getHorizonErrorResponse = (err: unknown): HorizonErrorResponse | null => {
  const errorLike = err as {
    response?: HorizonErrorResponse | { data?: HorizonErrorResponse; status?: number };
  };

  if (!errorLike.response) {
    return null;
  }

  if ('extras' in errorLike.response || 'detail' in errorLike.response) {
    return errorLike.response as HorizonErrorResponse;
  }

  return (errorLike.response as { data?: HorizonErrorResponse }).data ?? null;
};

const getStellarErrorMessage = (err: unknown): string => {
  if (!(err instanceof Error)) {
    return 'Transfer gerçekleştirilirken bir hata oluştu.';
  }

  const horizonResponse = getHorizonErrorResponse(err);
  const resultCodes = horizonResponse?.extras?.result_codes;
  const operationCode = resultCodes?.operations?.[0];
  const transactionCode = resultCodes?.transaction;

  if (operationCode === 'op_no_destination') {
    return 'Alıcı hesabı Stellar ağında henüz aktif değil. Alıcı önce Friendbot ile hesabını aktifleştirmeli.';
  }

  if (
    operationCode === 'op_underfunded' ||
    transactionCode === 'tx_insufficient_balance' ||
    transactionCode === 'tx_failed' && operationCode === 'op_underfunded'
  ) {
    return 'Yetersiz bakiye. Hesabınızda minimum 1 XLM kalmalı; tüm bakiyeyi gönderemezsiniz.';
  }

  if (operationCode === 'op_underfunded_destination') {
    return 'Alıcı hesabında bu transferi almak için yeterli bakiye yok.';
  }

  if (horizonResponse?.detail) {
    return horizonResponse.detail;
  }

  if (operationCode) {
    return `İşlem başarısız: ${operationCode}`;
  }

  if (transactionCode) {
    return `İşlem başarısız: ${transactionCode}`;
  }

  if (err.message.includes('status code 400')) {
    return 'Transfer reddedildi. Çok fazla XLM gönderiyor olabilirsiniz; hesabınızda minimum 1 XLM kalmalı.';
  }

  return err.message || 'Transfer gerçekleştirilirken bir hata oluştu.';
};

const MIN_RESERVE_BUFFER = 1.0001;

const getMinimumBalance = async (subentryCount: number) => {
  const ledger = await server.ledgers().order('desc').limit(1).call();
  const baseReserve = Number(ledger.records[0].base_reserve_in_stroops) / 10_000_000;
  return (2 + subentryCount) * baseReserve;
};

export const useStellar = () => {
  const [publicKey, setPublicKey] = useState<string>("");
  const [balance, setBalance] = useState<string>("0");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  // 1. Cüzdan Bağlantı Fonksiyonu
  const connectWallet = async () => {
  setLoading(true);
  setError(null);
  try {
    const { isConnected: extensionFound, error: connError } = await isConnected();
    if (connError || !extensionFound) {
      throw new Error("Freighter cüzdanı bulunamadı. Eklentiyi yükleyip sayfayı yenileyin.");
    }

    // requestAccess tek başına izin ister VE adresi döndürür — getAddress'e gerek yok
    const access = await requestAccess();
    if (access.error || !access.address) {
      throw new Error(access.error?.message || "Bağlantı isteği onaylanmadı.");
    }

    setPublicKey(access.address);
    await fetchBalance(access.address);
  } catch (err: any) {
    setError(err.message || "Cüzdan bağlanırken bir hata oluştu.");
  } finally {
    setLoading(false);
  }
};

  // 2. Cüzdan Bağlantısını Kesme
  const disconnectWallet = () => {
    setPublicKey("");
    setBalance("0");
    setTxHash(null);
    setError(null);
  };

  // 3. XLM Bakiyesi Sorgulama
  const fetchBalance = async (address: string) => {
    if (!address) return;
    try {
      const account = await server.loadAccount(address);
      // Yerel varlık olan XLM'i (native) buluyoruz
      const nativeBalance = account.balances.find(
        (b: any) => b.asset_type === 'native'
      );
      if (nativeBalance) {
        setBalance(Number(nativeBalance.balance).toFixed(4));
      } else {
        setBalance("0.0000");
      }
    } catch (err: any) {
      // Eğer hesap henüz ağda aktif edilmemişse (faucet kullanılmamışsa)
      if (err?.response?.status === 404) {
        setBalance("0 (Hesap Aktif Değil - Faucet Gerekli)");
      } else {
        setError("Bakiye güncellenirken hata oluştu.");
      }
    }
  };

  // 4. XLM Gönderme (Transaction Flow)
  const sendXLM = async (recipientAddress: string, amount: string) => {
    if (!publicKey) {
      setError("Önce cüzdanınızı bağlamalısınız.");
      return;
    }
    
    setLoading(true);
    setError(null);
    setTxHash(null);

    try {
      const formattedAmount = formatXlmAmount(amount);
      if (!formattedAmount || Number(formattedAmount) <= 0) {
        throw new Error('Lütfen geçerli bir gönderim miktarı girin.');
      }

      // Alıcı hesabın ağda aktif olup olmadığını kontrol et
      try {
        await server.loadAccount(recipientAddress);
      } catch (recipientErr: any) {
        if (recipientErr?.response?.status === 404) {
          throw new Error(
            'Alıcı hesabı Stellar ağında henüz aktif değil. Alıcı önce Friendbot ile hesabını aktifleştirmeli.'
          );
        }
        throw recipientErr;
      }

      // Gönderici hesabın güncel durumunu ağdan yükle
      const sourceAccount = await server.loadAccount(publicKey);
      const nativeBalance = sourceAccount.balances.find(
        (b: any) => b.asset_type === 'native'
      );
      const currentBalance = Number(nativeBalance?.balance ?? 0);
      const feeInXlm = Number(BASE_FEE) / 10_000_000;
      const minimumBalance = await getMinimumBalance(sourceAccount.subentry_count);
      const maxSendable = Math.max(0, currentBalance - minimumBalance - feeInXlm);

      if (Number(formattedAmount) > maxSendable) {
        throw new Error(
          `En fazla ${maxSendable.toFixed(4)} XLM gönderebilirsiniz. Stellar hesaplarında minimum ${minimumBalance.toFixed(1)} XLM kalmak zorundadır.`
        );
      }

      // 1. İşlemi (Transaction) İnşa Et
      const transaction = new TransactionBuilder(sourceAccount, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          Operation.payment({
            destination: recipientAddress,
            asset: Asset.native(),
            amount: formattedAmount,
          })
        )
        .setTimeout(30)
        .build();

      // 2. XDR formatına çevir ve Freighter ile imzalat
      const xdr = transaction.toXDR();
      const { signedTxXdr, error: signError } = await signTransaction(xdr, {
        networkPassphrase: Networks.TESTNET,
        address: publicKey,
      });

      if (signError || !signedTxXdr) {
        throw new Error(signError?.message || 'İşlem imzalanmadı veya iptal edildi.');
      }

      // 3. İmzalı işlemi Stellar Testnet ağına gönder
      const restoredTransaction = TransactionBuilder.fromXDR(
        signedTxXdr,
        Networks.TESTNET
      );
      const response = await server.submitTransaction(restoredTransaction);

      setTxHash(response.hash);
      await fetchBalance(publicKey);
    } catch (err: unknown) {
      console.error(err);
      setError(getStellarErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Cüzdan bağlıyken belirli aralıklarla bakiyeyi otomatik güncelle
  useEffect(() => {
    if (publicKey) {
      const interval = setInterval(() => fetchBalance(publicKey), 10000);
      return () => clearInterval(interval);
    }
  }, [publicKey]);

  return {
    publicKey,
    balance,
    loading,
    error,
    txHash,
    connectWallet,
    disconnectWallet,
    sendXLM,
    refreshBalance: () => fetchBalance(publicKey),
    minReserveBuffer: MIN_RESERVE_BUFFER,
  };
};
