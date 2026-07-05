# 🗳️ StellarPoll — Level 2 White Belt dApp

StellarPoll, Soroban akıllı kontratı üzerinde çalışan, gerçek zamanlı sonuçların anında güncellendiği merkeziyetsiz bir oylama uygulamasıdır.

## ✨ Özellikler (Level 2)

- **Çoklu Cüzdan**: StellarWalletsKit ile Freighter, xBull, LOBSTR desteği
- **Soroban Kontrat**: Rust ile yazılmış, testnet'e deploy edilmiş akıllı kontrat
- **3 Hata Tipi**: `WALLET_NOT_FOUND`, `USER_REJECTED`, `INSUFFICIENT_BALANCE`
- **İşlem Durumu**: `building → signing → submitting → success/error`
- **Gerçek Zamanlı**: Soroban `getEvents` ile `voted` event dinleme + 30s fallback polling
- **Tek Oy**: Her adres yalnızca bir kez oy kullanabilir

## 🛠️ Teknolojiler

| Teknoloji | Açıklama |
|---|---|
| React 19 + TypeScript | UI |
| Vite | Build tool |
| Tailwind CSS v4 | Stil |
| @creit.tech/stellar-wallets-kit | Çoklu cüzdan |
| @stellar/stellar-sdk | Stellar + Soroban |
| Soroban (Rust) | Akıllı kontrat |

## 🚀 Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükle
```bash
npm install
```

### 2. Kontratı Deploy Et (aşağıya bak)

### 3. .env Dosyası Oluştur
```bash
cp .env.example .env
# VITE_CONTRACT_ID= değerini deploy sonrası aldığın ID ile güncelle
```

### 4. Çalıştır
```bash
npm run dev
```

---

## 📦 Soroban Kontrat Deploy Talimatları

### Gereksinimler
```bash
# Rust kur
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Wasm target ekle
rustup target add wasm32-unknown-unknown

# Stellar CLI kur
cargo install stellar-cli --features opt
```

### Hızlı deploy (PowerShell)

```powershell
# İlk sefer: stellar keys generate --global deployer --network testnet --fund
.\scripts\deploy-contract.ps1
# Çıktıdaki VITE_* değerlerini .env dosyasına yapıştır
```

### Manuel deploy adımları
```bash
cd contract

# 1. Kontratı derle
cargo build --target wasm32-unknown-unknown --release

# 2. Testnet hesabı oluştur (ilk sefer)
stellar keys generate --global mywallet --network testnet --fund

# 3. Kontratı deploy et
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/stellar_poll.wasm \
  --source mywallet \
  --network testnet

# → Bu komut bir Contract ID çıktısı verir (C... ile başlar)
# Bu ID'yi .env dosyasına VITE_CONTRACT_ID olarak kaydet

# 4. Kontratı başlat (bir kere çalıştır)
stellar contract invoke \
  --id <CONTRACT_ID> \
  --source mywallet \
  --network testnet \
  -- init \
  --question "Stellar mi yoksa Ethereum mu tercih edersiniz?"
```

---

## 📋 Kontrat Bilgileri

- **Kontrat ID**: `VITE_CONTRACT_ID env değişkenine bak`
- **Ağ**: Stellar Testnet
- **RPC**: https://soroban-testnet.stellar.org
- **Explorer**: https://stellar.expert/explorer/testnet

## 📸 Ekran Görüntüleri

### Cüzdan Seçim Modalı (Çoklu Cüzdan)
![Wallet Modal](./screenshots/wallet-modal.png)

### Anket Ekranı — Cüzdan Bağlı
![Connected](./screenshots/connected.png)

### Oy Verme — İşlem Durumu
![TX Status](./screenshots/tx-status.png)

### Başarılı İşlem (Transaction Hash)
![TX Success](./screenshots/tx-success.png)

## 📁 Proje Yapısı

```
stellar-level-2/
├── contract/               # Soroban Rust akıllı kontratı
│   ├── Cargo.toml
│   └── src/lib.rs
├── src/
│   ├── App.tsx             # Ana UI
│   ├── hooks/
│   │   ├── useWallet.ts    # StellarWalletsKit — çoklu cüzdan
│   │   └── usePoll.ts      # Kontrat etkileşimi + tx durumu
│   ├── components/
│   │   ├── PollCard.tsx    # Anket UI
│   │   └── TxStatus.tsx    # İşlem durumu göstergesi
│   └── lib/
│       └── contract.ts     # Soroban RPC yardımcıları
└── .env.example
```

## 🌐 Ağ Bilgileri

- **Horizon**: https://horizon-testnet.stellar.org
- **Soroban RPC**: https://soroban-testnet.stellar.org
- **Friendbot**: https://friendbot.stellar.org
- **Explorer**: https://stellar.expert/explorer/testnet

## ✅ Senin yapman gerekenler (Level 2 submission)

1. GitHub'da **`stellar-level-2`** public repo oluştur
2. `.\scripts\deploy-contract.ps1` çalıştır → `.env` doldur
3. `npm install` → `npm run dev` → Freighter ile oy ver
4. Tx hash'i README'ye ekle (Stellar Explorer linki)
5. `screenshots/wallet-modal.png` al (cüzdan seçim ekranı)
6. Vercel'e deploy et (opsiyonel ama önerilir)
7. En az **2 commit** at → Rise In'e repo linkini gönder

---

MIT License
