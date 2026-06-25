import { useState } from 'react';
import { useStellar } from './hooks/useStellar';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Wallet, 
  Send, 
  Coins, 
  LogOut, 
  AlertCircle, 
  CheckCircle2, 
  Globe, 
  RefreshCw, 
  ExternalLink,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  Zap,
  Info
} from 'lucide-react';

function App() {
  const {
    publicKey,
    balance,
    loading,
    error,
    txHash,
    connectWallet,
    disconnectWallet,
    sendXLM,
    refreshBalance
  } = useStellar();

  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Helper to truncate wallet address
  const truncateAddress = (addr: string) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  // Validate form and send XLM
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!publicKey) {
      setFormError('Lütfen önce cüzdanınızı bağlayın.');
      return;
    }

    if (!recipient || recipient.trim() === '') {
      setFormError('Lütfen alıcı adresini girin.');
      return;
    }

    // Stellar addresses start with 'G' and are 56 characters long
    const cleanRecipient = recipient.trim();
    if (cleanRecipient.length !== 56 || !cleanRecipient.startsWith('G')) {
      setFormError('Geçersiz Stellar adresi. Adres "G" ile başlamalı ve 56 karakter uzunluğunda olmalıdır.');
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      setFormError('Lütfen geçerli bir gönderim miktarı girin.');
      return;
    }

    const currentBalance = parseFloat(balance);
    const sendAmount = parseFloat(amount);
    
    if (isNaN(currentBalance)) {
      setFormError('Hesap bakiyesi doğrulanamadı.');
      return;
    }

    if (sendAmount > currentBalance) {
      setFormError(`Yetersiz bakiye. Maksimum gönderebileceğiniz miktar: ${balance} XLM`);
      return;
    }

    try {
      await sendXLM(cleanRecipient, amount);
      // Clear form on success
      setRecipient('');
      setAmount('');
    } catch {
      // Errors are handled by the hook
    }
  };

  // Fast options for sending amount
  const setPercentageAmount = (percent: number) => {
    const currentBalance = parseFloat(balance);
    if (!isNaN(currentBalance) && currentBalance > 0) {
      // Leave a tiny buffer for transaction fees (Stellar fee is extremely low, but safe to keep 0.1 XLM)
      const buffer = 0.1;
      const calculated = Math.max(0, (currentBalance * percent) - buffer);
      setAmount(calculated.toFixed(4));
    }
  };

  const isUnfunded = balance.includes("Hesap Aktif Değil");

  return (
    <div className="relative min-h-screen bg-[#0b0d19] text-gray-100 overflow-hidden font-sans selection:bg-purple-500/30 selection:text-white">
      
      {/* Background Decorative Cosmic Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tr from-purple-900/40 to-indigo-900/10 blur-[120px] pointer-events-none animate-pulse-glow" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-pink-900/20 to-purple-950/30 blur-[150px] pointer-events-none animate-pulse-glow" style={{ animationDelay: '3s' }} />
      <div className="absolute top-[30%] right-[20%] w-[250px] h-[250px] rounded-full bg-indigo-500/5 blur-[80px] pointer-events-none" />

      {/* Grid Pattern overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      {/* Main Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col min-h-screen justify-between">
        
        {/* Header / Navbar */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between py-6 border-b border-white/5 backdrop-blur-md sticky top-0 z-50"
        >
          <div className="flex items-center space-x-3">
            {/* Stellar Logo */}
            <div className="p-2.5 bg-gradient-to-tr from-indigo-600 to-purple-600 rounded-xl shadow-lg shadow-indigo-500/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 12H9V22H15V12H22L12 2Z" fill="currentColor" />
              </svg>
            </div>
            <div>
              <span className="text-2xl font-bold font-outfit tracking-wider bg-gradient-to-r from-white via-indigo-200 to-purple-400 bg-clip-text text-transparent">
                StellarPay
              </span>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 text-[10px] tracking-widest font-semibold uppercase bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-md">
                Testnet
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {publicKey ? (
              <div className="flex items-center space-x-2 bg-white/5 border border-white/10 rounded-2xl p-1.5 pl-3 shadow-inner">
                <div className="flex items-center space-x-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-mono font-medium text-gray-300 hidden sm:inline-block">
                    {truncateAddress(publicKey)}
                  </span>
                  <span className="text-sm font-mono font-medium text-gray-300 sm:hidden">
                    {publicKey.slice(0, 4)}...{publicKey.slice(-4)}
                  </span>
                </div>
                <button
                  onClick={disconnectWallet}
                  title="Cüzdanı Kapat"
                  className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.02, boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)' }}
                whileTap={{ scale: 0.98 }}
                onClick={connectWallet}
                disabled={loading}
                className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-semibold text-sm shadow-lg shadow-purple-500/20 hover:brightness-110 transition-all duration-200 disabled:opacity-50"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Wallet className="w-4 h-4" />
                )}
                <span>Cüzdanı Bağla</span>
              </motion.button>
            )}
          </div>
        </motion.header>

        {/* Hero & Interactive Main Content Area */}
        <main className="flex-grow py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Hero Text & Features */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-6 space-y-8 text-center lg:text-left"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-semibold">
                <Globe className="w-3.5 h-3.5" />
                <span>Merkeziyetsiz Stellar Ödemeleri</span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold font-outfit tracking-tight leading-tight">
                Yeni Nesil <br className="hidden sm:inline" />
                <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                  Web3 Transferleri
                </span>
              </h1>
              <p className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto lg:mx-0">
                StellarPay ile cüzdanlar arası XLM transferlerinizi saniyeler içinde tamamlayın. Freighter cüzdan entegrasyonuyla güvenli ve düşük ücretli işlemlerin keyfini çıkarın.
              </p>
            </div>

            {/* Feature Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-lg mx-auto lg:mx-0">
              <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col items-center lg:items-start text-center lg:text-left hover:bg-white/10 transition-all duration-300">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl mb-3">
                  <Zap className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm mb-1 text-white">Yıldırım Hızında</h3>
                <p className="text-xs text-gray-500">İşlemler 3-5 saniye içinde tamamlanır.</p>
              </div>
              
              <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col items-center lg:items-start text-center lg:text-left hover:bg-white/10 transition-all duration-300">
                <div className="p-2 bg-purple-500/10 text-purple-400 rounded-xl mb-3">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm mb-1 text-white">Tam Güvenli</h3>
                <p className="text-xs text-gray-500">Cüzdan kontrolü tamamen sizdedir.</p>
              </div>

              <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col items-center lg:items-start text-center lg:text-left hover:bg-white/10 transition-all duration-300">
                <div className="p-2 bg-pink-500/10 text-pink-400 rounded-xl mb-3">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm mb-1 text-white">Sıfıra Yakın Ücret</h3>
                <p className="text-xs text-gray-500">Milyonda bir oranında gas ücreti ödeyin.</p>
              </div>
            </div>

            {!publicKey && (
              <div className="flex justify-center lg:justify-start">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={connectWallet}
                  className="flex items-center space-x-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold shadow-lg shadow-purple-500/20 hover:brightness-110 transition-all duration-200"
                >
                  <span>Cüzdanını Bağla ve Başla</span>
                  <ChevronRight className="w-5 h-5" />
                </motion.button>
              </div>
            )}
          </motion.div>

          {/* Right Column: Interaction Hub */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="lg:col-span-6 w-full max-w-md mx-auto"
          >
            {/* Wallet Status Hub */}
            <div className="relative">
              {/* Card Background Glow */}
              <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-purple-500/5 to-pink-500/10 rounded-3xl blur-2xl pointer-events-none" />

              <div className="relative bg-white/5 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 sm:p-8 card-glow shadow-2xl">
                
                <AnimatePresence mode="wait">
                  {!publicKey ? (
                    /* STATE: Disconnected */
                    <motion.div 
                      key="disconnected"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className="text-center py-8 space-y-6"
                    >
                      <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-3xl mx-auto flex items-center justify-center text-gray-400">
                        <Wallet className="w-10 h-10 text-indigo-400" />
                      </div>
                      <div className="space-y-2">
                        <h2 className="text-2xl font-bold font-outfit text-white">Portal Kilitli</h2>
                        <p className="text-sm text-gray-400 max-w-xs mx-auto">
                          Hesap bakiyenizi görmek ve Stellar ağında transfer yapmak için cüzdanınızı bağlayın.
                        </p>
                      </div>
                      
                      <button
                        onClick={connectWallet}
                        disabled={loading}
                        className="w-full flex items-center justify-center space-x-2 py-4 px-6 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold transition-all duration-300"
                      >
                        {loading ? (
                          <>
                            <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
                            <span>Bağlantı Kuruluyor...</span>
                          </>
                        ) : (
                          <>
                            <Wallet className="w-5 h-5 text-indigo-400" />
                            <span>Freighter ile Bağlan</span>
                          </>
                        )}
                      </button>
                    </motion.div>
                  ) : (
                    /* STATE: Connected */
                    <motion.div 
                      key="connected"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-6"
                    >
                      {/* Balance Widget */}
                      <div className="bg-gradient-to-br from-indigo-950/40 via-purple-950/20 to-black/20 border border-indigo-500/10 rounded-2xl p-5 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none" />
                        
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">CÜZDAN BAKİYESİ</span>
                            <div className="flex items-baseline mt-1 space-x-1">
                              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight font-outfit bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                                {balance.split(" ")[0]}
                              </span>
                              <span className="text-lg font-bold text-indigo-300 ml-1">XLM</span>
                            </div>
                          </div>
                          
                          <button
                            onClick={refreshBalance}
                            disabled={loading}
                            className="p-2 text-gray-400 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-xl transition-all duration-200 disabled:opacity-50"
                            title="Bakiyeyi Yenile"
                          >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                          </button>
                        </div>

                        {/* Unfunded Wallet Warning */}
                        {isUnfunded && (
                          <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start space-x-2.5">
                            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <div className="text-xs text-amber-300 leading-relaxed">
                              <p className="font-semibold mb-0.5">Hesap Henüz Aktif Değil</p>
                              <p>Testnet ağında bu hesabı aktif etmek için </p>
                              <a 
                                href={`https://laboratory.stellar.org/#friendbot?addr=${publicKey}`}
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="underline font-bold text-amber-400 hover:text-amber-300 inline-flex items-center"
                              >
                                Stellar Friendbot Faucet <ExternalLink className="w-3 h-3 ml-0.5 inline" />
                              </a>
                              <span> kullanabilirsiniz.</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Transaction Form */}
                      <form onSubmit={handleSend} className="space-y-4">
                        <div className="space-y-1.5">
                          <label htmlFor="recipient" className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                            Alıcı Adresi
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500">
                              <Wallet className="w-4.5 h-4.5" />
                            </div>
                            <input
                              id="recipient"
                              type="text"
                              placeholder="G..."
                              value={recipient}
                              onChange={(e) => {
                                setRecipient(e.target.value);
                                setFormError(null);
                              }}
                              className="w-full bg-black/40 border border-white/10 rounded-2xl py-3 pl-11 pr-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all duration-200"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label htmlFor="amount" className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                              Miktar (XLM)
                            </label>
                            <span className="text-xs text-gray-500">
                              Bakiyeniz: {balance.includes("Hesap Aktif Değil") ? "0" : balance} XLM
                            </span>
                          </div>
                          
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500">
                              <Coins className="w-4.5 h-4.5" />
                            </div>
                            <input
                              id="amount"
                              type="number"
                              step="any"
                              placeholder="0.00"
                              value={amount}
                              onChange={(e) => {
                                setAmount(e.target.value);
                                setFormError(null);
                              }}
                              className="w-full bg-black/40 border border-white/10 rounded-2xl py-3 pl-11 pr-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all duration-200"
                            />
                          </div>

                          {/* Quick Percentage Buttons */}
                          <div className="flex space-x-2 mt-1">
                            <button
                              type="button"
                              onClick={() => setPercentageAmount(0.25)}
                              className="grow py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-gray-400 hover:text-white transition-all duration-200"
                            >
                              25%
                            </button>
                            <button
                              type="button"
                              onClick={() => setPercentageAmount(0.5)}
                              className="grow py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-gray-400 hover:text-white transition-all duration-200"
                            >
                              50%
                            </button>
                            <button
                              type="button"
                              onClick={() => setPercentageAmount(0.75)}
                              className="grow py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-gray-400 hover:text-white transition-all duration-200"
                            >
                              75%
                            </button>
                            <button
                              type="button"
                              onClick={() => setPercentageAmount(1.0)}
                              className="grow py-1 text-[11px] font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-lg text-indigo-300 hover:text-indigo-200 transition-all duration-200"
                            >
                              Maks
                            </button>
                          </div>
                        </div>

                        {/* Submit Button */}
                        <motion.button
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          type="submit"
                          disabled={loading || isUnfunded}
                          className="w-full mt-2 flex items-center justify-center space-x-2 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-purple-500/20 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200"
                        >
                          {loading ? (
                            <>
                              <RefreshCw className="w-4.5 h-4.5 animate-spin" />
                              <span>Transfer Ediliyor...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-4.5 h-4.5" />
                              <span>XLM Gönder</span>
                            </>
                          )}
                        </motion.button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Global Status Indicators (Errors, Succesess) inside the card */}
                <div className="mt-4 space-y-3">
                  <AnimatePresence>
                    {/* Hook Errors */}
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start space-x-3 text-red-300"
                      >
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
                        <div className="text-xs">
                          <p className="font-bold">Bir Hata Oluştu</p>
                          <p className="mt-0.5 leading-relaxed">{error}</p>
                        </div>
                      </motion.div>
                    )}

                    {/* Local Form Validation Errors */}
                    {formError && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start space-x-3 text-amber-300"
                      >
                        <AlertCircle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                        <div className="text-xs">
                          <p className="font-bold">Giriş Hatası</p>
                          <p className="mt-0.5 leading-relaxed">{formError}</p>
                        </div>
                      </motion.div>
                    )}

                    {/* Success Message & Tx Hash */}
                    {txHash && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start space-x-3 text-emerald-300"
                      >
                        <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400 mt-0.5" />
                        <div className="text-xs grow">
                          <p className="font-bold">Transfer Başarılı!</p>
                          <p className="mt-0.5 text-gray-400 font-mono break-all bg-black/30 p-2 rounded-lg border border-white/5 my-1.5 selection:bg-emerald-500/20">
                            {txHash}
                          </p>
                          <a
                            href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center space-x-1 text-emerald-400 hover:text-emerald-300 hover:underline font-bold transition-all duration-200 mt-1"
                          >
                            <span>Stellar.expert ile Gör</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>
          </motion.div>

        </main>

        {/* Footer */}
        <motion.footer 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="border-t border-white/5 py-8 text-center text-xs text-gray-500 space-y-2 mt-8"
        >
          <p>© {new Date().getFullYear()} StellarPay. Tüm hakları saklıdır.</p>
          <p className="flex items-center justify-center space-x-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
            <span>Stellar Testnet Ağı ile senkronize çalışır.</span>
          </p>
        </motion.footer>

      </div>
    </div>
  );
}

export default App;
