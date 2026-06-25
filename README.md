# 🚀 StellarPay — Modern Stellar Web3 Payment Portal

StellarPay, Stellar Testnet ağı üzerinde XLM transferlerini hızlı ve güvenli bir şekilde gerçekleştirmenizi sağlayan modern bir Web3 dApp'tir. Freighter cüzdan entegrasyonu ile cüzdanınızı bağlayabilir, bakiyenizi görüntüleyebilir ve anında XLM gönderebilirsiniz.

## ✨ Özellikler

- **Cüzdan Bağlantısı**: Freighter cüzdan ile tek tıkla bağlanma/çıkış
- **Bakiye Görüntüleme**: Anlık XLM bakiye takibi (10 saniyede bir otomatik güncelleme)
- **XLM Transferi**: Testnet üzerinde güvenli XLM gönderimi
- **İşlem Geri Bildirimi**: Başarı/hata durumları + Transaction Hash + Stellar Explorer linki
- **Form Validasyonu**: Adres formatı, miktar ve bakiye kontrolü
- **Hızlı Miktar Seçimi**: %25, %50, %75, Maks butonları ile kolay miktar belirleme
- **Unfunded Hesap Desteği**: Aktif olmayan hesaplar için Friendbot yönlendirmesi
- **Modern UI**: Glassmorphism, gradient efektler, Framer Motion animasyonları

## 🛠️ Teknolojiler

| Teknoloji | Açıklama |
|---|---|
| [Vite](https://vite.dev/) | Build tool |
| [React 19](https://react.dev/) | UI framework |
| [TypeScript](https://www.typescriptlang.org/) | Type safety |
| [Tailwind CSS v4](https://tailwindcss.com/) | Styling |
| [Framer Motion](https://www.framer.com/motion/) | Animasyonlar |
| [Lucide React](https://lucide.dev/) | İkon seti |
| [@stellar/stellar-sdk](https://github.com/stellar/js-stellar-sdk) | Stellar ağ işlemleri |
| [@stellar/freighter-api](https://github.com/nicktpmckay/freighter-api) | Freighter cüzdan entegrasyonu |

## 📋 Ön Gereksinimler

- [Node.js](https://nodejs.org/) (v18 veya üzeri)
- [Freighter Wallet](https://freighter.app/) tarayıcı uzantısı
- Freighter'da **Testnet** ağının seçili olması

## 🚀 Kurulum ve Çalıştırma

```bash
# 1. Repo'yu klonlayın
git clone https://github.com/YOUR_USERNAME/stellar-frontend-challenge.git
cd stellar-frontend-challenge

# 2. Bağımlılıkları yükleyin
npm install

# 3. Geliştirme sunucusunu başlatın
npm run dev
```

Tarayıcınızda `http://localhost:5173` adresini açın.

## 📖 Kullanım

1. **Freighter Cüzdan Kurulumu**: [freighter.app](https://freighter.app/) adresinden Freighter uzantısını yükleyin
2. **Testnet Seçimi**: Freighter ayarlarından ağı "Testnet" olarak değiştirin
3. **Cüzdanı Bağlayın**: "Cüzdanı Bağla" butonuna tıklayın
4. **Hesabı Aktifleştirin**: İlk kez kullanıyorsanız, [Stellar Friendbot](https://laboratory.stellar.org/#friendbot) ile hesabınıza test XLM alın
5. **XLM Gönderin**: Alıcı adresini ve miktarı girerek transfer yapın
6. **İşlemi Takip Edin**: Başarılı işlem sonrası Stellar Explorer üzerinden detayları görüntüleyin

## 📸 Ekran Görüntüleri

### Cüzdan Bağlı Değil (Portal Kilitli)
![Wallet Disconnected](./screenshots/disconnected.png)

### Cüzdan Bağlı — Bakiye Görüntüleme
![Wallet Connected](./screenshots/connected.png)

### Başarılı XLM Transferi
![Transaction Success](./screenshots/transaction-success.png)

### İşlem Sonucu — Transaction Hash
![Transaction Result](./screenshots/transaction-result.png)

## 📁 Proje Yapısı

```
stellar/
├── index.html                  # Ana HTML, Google Fonts, SEO meta tags
├── vite.config.ts              # Vite + Tailwind CSS v4 yapılandırması
├── package.json                # Proje bağımlılıkları
├── src/
│   ├── main.tsx                # React entry point + Buffer polyfill
│   ├── index.css               # Tailwind CSS v4 + custom stiller
│   ├── App.tsx                 # ★ Ana UI bileşeni
│   └── hooks/
│       └── useStellar.ts       # Stellar Web3 custom hook
└── screenshots/                # Ekran görüntüleri
```

## 🏗️ Mimari

Proje tek bir custom hook (`useStellar`) etrafında inşa edilmiştir:

```
App.tsx (UI Layer)
  └── useStellar.ts (Business Logic)
        ├── Freighter API → Cüzdan bağlantısı
        └── Stellar SDK → Ağ işlemleri (bakiye, transfer)
```

## 🌐 Ağ Bilgileri

- **Ağ**: Stellar Testnet
- **Horizon URL**: `https://horizon-testnet.stellar.org`
- **Explorer**: [Stellar Expert (Testnet)](https://stellar.expert/explorer/testnet)
- **Faucet**: [Stellar Friendbot](https://laboratory.stellar.org/#friendbot)

## 📄 Lisans

MIT License — Detaylar için [LICENSE](./LICENSE) dosyasına bakın.
