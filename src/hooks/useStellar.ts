import { useState, useEffect } from 'react';
import {
  isConnected,
  getAddress,
  signTransaction,
  requestAccess,
} from '@stellar/freighter-api';
import {
  Horizon,
  TransactionBuilder,
  Networks,
  Asset,
  Operation,
} from '@stellar/stellar-sdk';

// Stellar Testnet Horizon Sunucusu
const HORIZON_SERVER_URL = "https://horizon-testnet.stellar.org";
const server = new Horizon.Server(HORIZON_SERVER_URL);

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
      const connected = await isConnected();
      if (!connected) {
        throw new Error("Freighter cüzdanı tarayıcınızda yüklü değil!");
      }

      // Freighter v6: requestAccess ile izin iste, getAddress ile adresi al
      await requestAccess();
      const addressResult = await getAddress();
      
      if (addressResult && addressResult.address) {
        setPublicKey(addressResult.address);
        await fetchBalance(addressResult.address);
      } else {
        throw new Error("Cüzdan adresi alınamadı. Lütfen kilitli olmadığından emin olun.");
      }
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
      // Gönderici hesabın güncel durumunu ağdan yükle
      const sourceAccount = await server.loadAccount(publicKey);

      // 1. İşlemi (Transaction) İnşa Et
      const transaction = new TransactionBuilder(sourceAccount, {
        fee: "100000", // Base fee (0.01 XLM max limit ayarı)
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          Operation.payment({
            destination: recipientAddress,
            asset: Asset.native(),
            amount: amount,
          })
        )
        .setTimeout(30) // 30 saniye zaman aşımı
        .build();

      // 2. XDR formatına çevir ve Freighter ile İmzalat
      const xdr = transaction.toXDR();
      const signResult = await signTransaction(xdr, {
        networkPassphrase: Networks.TESTNET,
      });

      // Freighter v6: signTransaction doğrudan signed XDR string döner
      const signedXdr = typeof signResult === 'string' 
        ? signResult 
        : (signResult as any).signedTxXdr || (signResult as any);

      // 3. İmzalı işlemi Stellar Testnet Ağına Gönder
      const restoredTransaction = TransactionBuilder.fromXDR(
        signedXdr,
        Networks.TESTNET
      );
      const response = await server.submitTransaction(restoredTransaction);

      if ((response as any).successful) {
        setTxHash((response as any).hash);
        // İşlem başarılı olduğu için bakiyeyi hemen güncelle
        await fetchBalance(publicKey);
      } else {
        throw new Error("İşlem ağ tarafından reddedildi.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Transfer gerçekleştirilirken bir hata oluştu.");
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
    refreshBalance: () => fetchBalance(publicKey)
  };
};
