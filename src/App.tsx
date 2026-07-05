import { useState, useEffect, useCallback, useRef } from 'react';
import {
  StellarWalletsKit,
  WalletNetwork,
  ISupportedWallet,
  FREIGHTER_ID,
  XBULL_ID,
  LOBSTR_ID
} from '@creit.tech/stellar-wallets-kit';
import * as sdk from '@stellar/stellar-sdk';

// ─── Types ────────────────────────────────────────────

interface Campaign {
  id: number;
  creator: string;
  title: string;
  description: string;
  goal: bigint;
  deadline: number;
  raised: bigint;
  withdrawn: boolean;
}

interface ContractEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
  ledger: number;
  timestamp: number;
}

type TxStatus = 'idle' | 'building' | 'signing' | 'submitting' | 'success' | 'error';
type WalletErrorCode = 'WALLET_NOT_FOUND' | 'USER_REJECTED' | 'INSUFFICIENT_BALANCE' | 'UNKNOWN';

// ─── Constants ────────────────────────────────────────

const RPC_URL = 'https://soroban-testnet.stellar.org';
const HORIZON_URL = 'https://horizon-testnet.stellar.org';
const CONTRACT_ID = import.meta.env.VITE_CONTRACT_ID || '';
const NETWORK_PASSPHRASE = sdk.Networks.TESTNET;

// ─── Utility Functions ────────────────────────────────

export function xlmToStroops(xlm: string): bigint {
  const parts = xlm.split('.');
  const whole = BigInt(parts[0]) * 10_000_000n;
  if (parts.length === 1) return whole;
  const frac = parts[1].padEnd(7, '0').slice(0, 7);
  return whole + BigInt(frac);
}

export function stroopsToXlm(s: bigint): string {
  const sign = s < 0n ? '-' : '';
  const abs = s < 0n ? -s : s;
  const whole = abs / 10_000_000n;
  const frac = (abs % 10_000_000n).toString().padStart(7, '0').slice(0, 4);
  return `${sign}${whole}.${frac}`;
}

export function progressPercent(raised: bigint, goal: bigint): number {
  if (goal === 0n) return 0;
  const pct = Number((raised * 100n) / goal);
  return Math.min(pct, 100);
}

export function isExpired(deadline: number): boolean {
  return Date.now() / 1000 > deadline;
}

export function explorerTx(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

export function classifyError(err: unknown): WalletErrorCode {
  const msg = String(err).toLowerCase();
  const code = (err as { code?: number })?.code;

  if (code === -4 || msg.includes('not installed') || msg.includes('not found') || msg.includes('no extension')) {
    return 'WALLET_NOT_FOUND';
  }
  if (code === -3 || msg.includes('rejected') || msg.includes('denied') || msg.includes('cancelled') || msg.includes('user declined')) {
    return 'USER_REJECTED';
  }
  if (msg.includes('insufficient') || msg.includes('underfunded') || msg.includes('not enough')) {
    return 'INSUFFICIENT_BALANCE';
  }
  return 'UNKNOWN';
}

// ─── Contract Helpers ─────────────────────────────────

const rpcServer = new sdk.rpc.Server(RPC_URL);

function getScVal(type: string, value: unknown): sdk.xdr.ScVal {
  switch (type) {
    case 'address':
      return sdk.nativeToScVal(sdk.Address.fromString(value as string), { type: 'address' });
    case 'u32':
      return sdk.nativeToScVal(value as number, { type: 'u32' });
    case 'i128':
      return sdk.nativeToScVal(value as bigint, { type: 'i128' });
    case 'u64':
      return sdk.nativeToScVal(value as number, { type: 'u64' });
    case 'string':
      return sdk.nativeToScVal(value as string, { type: 'string' });
    default:
      return sdk.nativeToScVal(value);
  }
}

async function callRead(caller: string, method: string, args: sdk.xdr.ScVal[] = []): Promise<sdk.xdr.ScVal | null> {
  const account = await rpcServer.getAccount(caller);
  const contract = new sdk.Contract(CONTRACT_ID);
  const tx = new sdk.TransactionBuilder(account, {
    fee: '100',
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await rpcServer.simulateTransaction(tx);
  if (sdk.rpc.Api.isSimulationError(sim)) return null;
  return (sim as sdk.rpc.Api.SimulateTransactionSuccessResponse).result?.retval ?? null;
}

async function buildWriteTx(caller: string, method: string, args: sdk.xdr.ScVal[] = []): Promise<string> {
  const account = await rpcServer.getAccount(caller);
  const contract = new sdk.Contract(CONTRACT_ID);
  const tx = new sdk.TransactionBuilder(account, {
    fee: '10000000',
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(120)
    .build();

  const sim = await rpcServer.simulateTransaction(tx);
  if (sdk.rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed: ${JSON.stringify(sim)}`);
  }
  const assembled = sdk.rpc.assembleTransaction(tx, sim).build();
  return assembled.toXDR();
}

async function submitTx(signedXdr: string): Promise<{ hash: string; ledger: number }> {
  const tx = sdk.TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const response = await rpcServer.sendTransaction(tx);

  if (response.status === 'ERROR') {
    throw new Error(`Transaction failed: ${response.errorResult?.toXDR('base64') || 'Unknown error'}`);
  }

  let result = await rpcServer.getTransaction(response.hash);
  let attempts = 0;
  while (result.status === sdk.rpc.Api.GetTransactionStatus.NOT_FOUND && attempts < 20) {
    await new Promise(r => setTimeout(r, 1500));
    result = await rpcServer.getTransaction(response.hash);
    attempts++;
  }

  if (result.status === sdk.rpc.Api.GetTransactionStatus.SUCCESS) {
    return { hash: response.hash, ledger: result.ledger };
  }
  throw new Error(`Transaction failed with status: ${result.status}`);
}

// ─── Campaign Parsing ─────────────────────────────────

function parseCampaign(scVal: sdk.xdr.ScVal): Campaign {
  const native = sdk.scValToNative(scVal) as Record<string, unknown>;
  return {
    id: Number(native.id),
    creator: String(native.creator),
    title: String(native.title),
    description: String(native.description),
    goal: BigInt(String(native.goal)),
    deadline: Number(native.deadline),
    raised: BigInt(String(native.raised)),
    withdrawn: Boolean(native.withdrawn),
  };
}

async function getAllCampaigns(caller: string): Promise<Campaign[]> {
  const countVal = await callRead(caller, 'get_campaign_count');
  if (!countVal) return [];
  const count = Number(sdk.scValToNative(countVal));

  const campaigns: Campaign[] = [];
  for (let i = 0; i < count; i++) {
    const val = await callRead(caller, 'get_campaign', [getScVal('u32', i)]);
    if (val) campaigns.push(parseCampaign(val));
  }
  return campaigns;
}

// ─── Wallet Kit Setup ─────────────────────────────────

let walletKit: StellarWalletsKit | null = null;

function getWalletKit(): StellarWalletsKit {
  if (!walletKit) {
    walletKit = new StellarWalletsKit({
      network: WalletNetwork.TESTNET,
      selectedWalletId: FREIGHTER_ID,
      modules: [],
    });
  }
  return walletKit;
}

// ─── App Component ────────────────────────────────────

export default function App() {
  // Wallet state
  const [address, setAddress] = useState<string>('');
  const [balance, setBalance] = useState<string>('');
  const [connected, setConnected] = useState(false);

  // Campaign state
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(false);

  // TX state
  const [txStatus, setTxStatus] = useState<TxStatus>('idle');
  const [txHash, setTxHash] = useState('');
  const [txError, setTxError] = useState('');
  const [txErrorCode, setTxErrorCode] = useState<WalletErrorCode | ''>('');

  // UI state
  const [activeTab, setActiveTab] = useState<'campaigns' | 'events'>('campaigns');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [events, setEvents] = useState<ContractEvent[]>([]);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formGoal, setFormGoal] = useState('');
  const [formDays, setFormDays] = useState('');

  // Contribute input per campaign
  const [contributeAmounts, setContributeAmounts] = useState<Record<number, string>>({});

  const eventsRef = useRef<ContractEvent[]>([]);

  // ─── Balance Fetch ────────────────────────────────

  const fetchBalance = useCallback(async (addr: string) => {
    try {
      const resp = await fetch(`${HORIZON_URL}/accounts/${addr}`);
      if (!resp.ok) return;
      const data = await resp.json();
      const native = data.balances?.find((b: { asset_type: string }) => b.asset_type === 'native');
      if (native) setBalance(parseFloat(native.balance).toFixed(2));
    } catch { /* ignore */ }
  }, []);

  // ─── Wallet Connect ──────────────────────────────

  const connectWallet = async () => {
    try {
      const kit = getWalletKit();
      await kit.openModal({
        onWalletSelected: async (option: ISupportedWallet) => {
          kit.setWallet(option.id);
          const { address: addr } = await kit.getAddress();
          setAddress(addr);
          setConnected(true);
          fetchBalance(addr);
        },
      });
    } catch (err) {
      const code = classifyError(err);
      setTxErrorCode(code);
      if (code === 'WALLET_NOT_FOUND') setTxError('Wallet extension not found. Please install Freighter, xBull, or LOBSTR.');
      else if (code === 'USER_REJECTED') setTxError('Connection cancelled.');
      else setTxError(String(err));
      setTxStatus('error');
    }
  };

  const disconnectWallet = () => {
    setAddress('');
    setBalance('');
    setConnected(false);
    setCampaigns([]);
    setTxStatus('idle');
    setTxHash('');
    setTxError('');
    setTxErrorCode('');
  };

  // ─── Load Campaigns ──────────────────────────────

  const loadCampaigns = useCallback(async () => {
    if (!connected || !address || !CONTRACT_ID) return;
    setLoading(true);
    try {
      const data = await getAllCampaigns(address);
      setCampaigns(data);
    } catch (err) {
      console.error('Failed to load campaigns:', err);
    } finally {
      setLoading(false);
    }
  }, [connected, address]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // ─── Auto Balance Refresh ────────────────────────

  useEffect(() => {
    if (!connected || !address) return;
    const interval = setInterval(() => fetchBalance(address), 20000);
    return () => clearInterval(interval);
  }, [connected, address, fetchBalance]);

  // ─── Event Streaming ─────────────────────────────

  useEffect(() => {
    if (!connected || !CONTRACT_ID) return;

    const pollEvents = async () => {
      try {
        const latestLedger = await rpcServer.getLatestLedger();
        const startLedger = Math.max(1, latestLedger.sequence - 100);

        const response = await rpcServer.getEvents({
          startLedger,
          filters: [
            {
              type: 'contract' as sdk.rpc.Api.EventFilterType,
              contractIds: [CONTRACT_ID],
            },
          ],
          limit: 20,
        });

        if (response.events?.length) {
          const newEvents: ContractEvent[] = response.events.map((e) => {
            let type = 'unknown';
            let data: Record<string, unknown> = {};

            try {
              if (e.topic?.length >= 2) {
                type = sdk.scValToNative(e.topic[1]) as string;
              }
              if (e.value) {
                data = sdk.scValToNative(e.value) as Record<string, unknown>;
              }
            } catch { /* parse error */ }

            return { id: e.id, type, data, ledger: e.ledger, timestamp: Date.now() };
          });

          const existing = new Set(eventsRef.current.map(e => e.id));
          const fresh = newEvents.filter(e => !existing.has(e.id));

          if (fresh.length > 0) {
            const updated = [...fresh, ...eventsRef.current].slice(0, 20);
            eventsRef.current = updated;
            setEvents(updated);

            // Refresh campaigns after new events
            setTimeout(loadCampaigns, 2000);
          }
        }
      } catch { /* ignore polling errors */ }
    };

    const interval = setInterval(pollEvents, 8000);
    pollEvents(); // initial fetch
    return () => clearInterval(interval);
  }, [connected, loadCampaigns]);

  // ─── Transaction Helpers ──────────────────────────

  const executeTx = async (buildFn: () => Promise<string>) => {
    setTxStatus('building');
    setTxHash('');
    setTxError('');
    setTxErrorCode('');

    try {
      const xdr = await buildFn();
      setTxStatus('signing');

      const kit = getWalletKit();
      const { signedTxXdr } = await kit.signTransaction(unsignedXdr => Promise.resolve(signedTxXdr), {
        xdr,
        networkPassphrase: NETWORK_PASSPHRASE,
        address,
      });

      setTxStatus('submitting');
      const result = await submitTx(signedTxXdr);

      setTxHash(result.hash);
      setTxStatus('success');

      // Refresh data after success
      setTimeout(loadCampaigns, 3000);
      setTimeout(() => fetchBalance(address), 3000);
    } catch (err) {
      const code = classifyError(err);
      setTxErrorCode(code);

      if (code === 'USER_REJECTED') setTxError('Transaction was rejected by user.');
      else if (code === 'INSUFFICIENT_BALANCE') setTxError('Insufficient XLM balance.');
      else if (code === 'WALLET_NOT_FOUND') setTxError('Wallet not found.');
      else setTxError(String(err));

      setTxStatus('error');
    }
  };

  // ─── Campaign Actions ────────────────────────────

  const handleCreateCampaign = () => {
    if (!formTitle || !formGoal || !formDays) return;
    const goalStroops = xlmToStroops(formGoal);
    const deadlineTs = Math.floor(Date.now() / 1000) + parseInt(formDays) * 86400;

    executeTx(() => buildWriteTx(address, 'create_campaign', [
      getScVal('address', address),
      getScVal('string', formTitle),
      getScVal('string', formDesc || 'No description'),
      getScVal('i128', goalStroops),
      getScVal('u64', deadlineTs),
    ]));

    setShowCreateModal(false);
    setFormTitle('');
    setFormDesc('');
    setFormGoal('');
    setFormDays('');
  };

  const handleContribute = (campaignId: number) => {
    const amount = contributeAmounts[campaignId];
    if (!amount || parseFloat(amount) <= 0) return;

    executeTx(() => buildWriteTx(address, 'contribute', [
      getScVal('address', address),
      getScVal('u32', campaignId),
      getScVal('i128', xlmToStroops(amount)),
    ]));

    setContributeAmounts(prev => ({ ...prev, [campaignId]: '' }));
  };

  const handleWithdraw = (campaignId: number) => {
    executeTx(() => buildWriteTx(address, 'withdraw', [
      getScVal('u32', campaignId),
    ]));
  };

  const handleRefund = (campaignId: number) => {
    executeTx(() => buildWriteTx(address, 'refund', [
      getScVal('address', address),
      getScVal('u32', campaignId),
    ]));
  };

  // ─── Campaign Status ─────────────────────────────

  const getCampaignStatus = (c: Campaign) => {
    if (c.withdrawn) return { label: 'Withdrawn', className: 'badge-withdrawn' };
    if (c.raised >= c.goal) return { label: 'Funded ✓', className: 'badge-funded' };
    if (isExpired(c.deadline)) return { label: 'Ended', className: 'badge-ended' };
    return { label: 'Active', className: 'badge-active' };
  };

  // ─── Render ───────────────────────────────────────

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-logo">
          <span>⭐</span> StarFund
        </div>
        <div className="wallet-section">
          {connected ? (
            <>
              <div className="wallet-chip">
                <span className="address">{address.slice(0, 4)}...{address.slice(-4)}</span>
                <span className="balance">{balance} XLM</span>
              </div>
              <button className="btn btn-disconnect" onClick={disconnectWallet}>
                Disconnect
              </button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={connectWallet}>
              🔗 Connect Wallet
            </button>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="hero">
        <h1>Decentralized Crowdfunding</h1>
        <p>Create campaigns, contribute XLM, and fund ideas — all on-chain with Soroban smart contracts.</p>
      </section>

      {/* TX Status */}
      {txStatus !== 'idle' && (
        <div className={`tx-status tx-${txStatus}`}>
          <div className="tx-status-content">
            {(txStatus === 'building' || txStatus === 'signing' || txStatus === 'submitting') && (
              <div className="tx-spinner" />
            )}
            {txStatus === 'success' && <span>✅</span>}
            {txStatus === 'error' && <span>❌</span>}
            <div>
              <div className="tx-label">
                {txStatus === 'building' && 'Building transaction...'}
                {txStatus === 'signing' && 'Waiting for wallet signature...'}
                {txStatus === 'submitting' && 'Submitting to network...'}
                {txStatus === 'success' && 'Transaction successful!'}
                {txStatus === 'error' && `Error${txErrorCode ? ` [${txErrorCode}]` : ''}`}
              </div>
              {txStatus === 'success' && txHash && (
                <div className="tx-hash">
                  Hash: <a href={explorerTx(txHash)} target="_blank" rel="noopener noreferrer">{txHash.slice(0, 16)}...</a>
                </div>
              )}
              {txStatus === 'error' && txError && (
                <div className="tx-error-msg">{txError}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {!connected ? (
        <div className="connect-prompt">
          <p>🔒</p>
          <p>Connect Your Wallet</p>
          <p>Connect with Freighter, xBull, or LOBSTR to start crowdfunding</p>
          <button className="btn btn-primary" onClick={connectWallet}>🔗 Connect Wallet</button>
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div className="toolbar">
            <div className="tabs">
              <button className={`tab ${activeTab === 'campaigns' ? 'active' : ''}`} onClick={() => setActiveTab('campaigns')}>
                🚀 Campaigns
              </button>
              <button className={`tab ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>
                📡 Live Feed {events.length > 0 && `(${events.length})`}
              </button>
            </div>
            {activeTab === 'campaigns' && (
              <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
                + New Campaign
              </button>
            )}
          </div>

          {/* Campaigns Tab */}
          {activeTab === 'campaigns' && (
            loading ? (
              <div className="empty-state">
                <p>⏳</p>
                <p>Loading campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="empty-state">
                <p>📭</p>
                <p>No campaigns yet</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 8 }}>
                  Create the first campaign to get started!
                </p>
              </div>
            ) : (
              <div className="campaigns-grid">
                {campaigns.map((c) => {
                  const status = getCampaignStatus(c);
                  const pct = progressPercent(c.raised, c.goal);
                  const expired = isExpired(c.deadline);
                  const funded = c.raised >= c.goal;
                  const deadlineDate = new Date(c.deadline * 1000).toLocaleDateString();
                  const isCreator = c.creator === address;

                  return (
                    <div className="campaign-card" key={c.id}>
                      <div className="campaign-card-header">
                        <div className="campaign-title">{c.title}</div>
                        <span className={`badge ${status.className}`}>{status.label}</span>
                      </div>
                      <div className="campaign-desc">{c.description}</div>

                      <div className="progress-container">
                        <div className="progress-bar-bg">
                          <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="progress-stats">
                          <span className="progress-raised">{stroopsToXlm(c.raised)} XLM</span>
                          <span className="progress-percent">{pct}%</span>
                          <span className="progress-goal">{stroopsToXlm(c.goal)} XLM</span>
                        </div>
                      </div>

                      <div className="campaign-stats">
                        <div className="stat">
                          <span className="stat-label">Deadline</span>
                          <span className="stat-value">{deadlineDate}</span>
                        </div>
                        <div className="stat">
                          <span className="stat-label">Creator</span>
                          <span className="stat-value">{c.creator.slice(0, 4)}...{c.creator.slice(-4)}</span>
                        </div>
                      </div>

                      <div className="campaign-actions">
                        {/* Active campaign — contribute */}
                        {!expired && !c.withdrawn && !funded && (
                          <div className="contribute-input-row" style={{ width: '100%' }}>
                            <input
                              type="number"
                              className="contribute-input"
                              placeholder="XLM"
                              step="0.1"
                              min="0.1"
                              value={contributeAmounts[c.id] || ''}
                              onChange={(e) => setContributeAmounts(prev => ({ ...prev, [c.id]: e.target.value }))}
                            />
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleContribute(c.id)}
                              disabled={txStatus === 'building' || txStatus === 'signing' || txStatus === 'submitting'}
                            >
                              Contribute
                            </button>
                          </div>
                        )}

                        {/* Funded — creator can withdraw */}
                        {funded && !c.withdrawn && isCreator && (
                          <button
                            className="btn btn-success"
                            onClick={() => handleWithdraw(c.id)}
                            disabled={txStatus === 'building' || txStatus === 'signing' || txStatus === 'submitting'}
                          >
                            💰 Withdraw Funds
                          </button>
                        )}

                        {/* Ended + not funded — refund */}
                        {expired && !funded && !c.withdrawn && (
                          <button
                            className="btn btn-warning btn-sm"
                            onClick={() => handleRefund(c.id)}
                            disabled={txStatus === 'building' || txStatus === 'signing' || txStatus === 'submitting'}
                          >
                            🔄 Refund
                          </button>
                        )}

                        {/* Withdrawn badge */}
                        {c.withdrawn && (
                          <span className="badge badge-withdrawn">Funds Withdrawn</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* Events Tab */}
          {activeTab === 'events' && (
            <div className="event-feed">
              {events.length === 0 ? (
                <div className="event-empty">
                  <p>📡</p>
                  <p>Listening for contract events...</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 8 }}>
                    Events will appear here as they happen on-chain
                  </p>
                </div>
              ) : (
                events.map((evt) => (
                  <div className="event-item" key={evt.id}>
                    <div className="event-dot" />
                    <div className="event-content">
                      <div className="event-type">{evt.type}</div>
                      <div className="event-detail">
                        {evt.type === 'created' && `Campaign #${(evt.data as unknown[])?.[0]} created — Goal: ${stroopsToXlm(BigInt(String((evt.data as unknown[])?.[2] || 0)))} XLM`}
                        {evt.type === 'contrib' && `Contribution to #${(evt.data as unknown[])?.[0]} — ${stroopsToXlm(BigInt(String((evt.data as unknown[])?.[2] || 0)))} XLM`}
                        {evt.type === 'goal' && `🎯 Campaign #${(evt.data as unknown[])?.[0]} reached its goal!`}
                        {evt.type === 'withdraw' && `💰 Campaign #${(evt.data as unknown[])?.[0]} — Funds withdrawn`}
                        {evt.type === 'refund' && `🔄 Refund from #${(evt.data as unknown[])?.[0]}`}
                        {!['created', 'contrib', 'goal', 'withdraw', 'refund'].includes(evt.type) && JSON.stringify(evt.data)}
                      </div>
                      <div className="event-time">Ledger #{evt.ledger} — {new Date(evt.timestamp).toLocaleTimeString()}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>🚀 Create Campaign</h2>

            <div className="form-group">
              <label>Campaign Title</label>
              <input
                type="text"
                placeholder="My Awesome Project"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                placeholder="Describe your campaign..."
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Goal (XLM)</label>
              <input
                type="number"
                placeholder="100"
                step="1"
                min="1"
                value={formGoal}
                onChange={(e) => setFormGoal(e.target.value)}
              />
              <small>Minimum 1 XLM</small>
            </div>

            <div className="form-group">
              <label>Duration (Days)</label>
              <input
                type="number"
                placeholder="30"
                min="1"
                max="365"
                value={formDays}
                onChange={(e) => setFormDays(e.target.value)}
              />
              <small>1–365 days</small>
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCreateCampaign}
                disabled={!formTitle || !formGoal || !formDays}
              >
                🚀 Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="footer">
        <p>
          ⭐ StarFund — Built on{' '}
          <a href="https://stellar.org" target="_blank" rel="noopener noreferrer">Stellar</a>
          {' '}with Soroban Smart Contracts
        </p>
      </footer>
    </div>
  );
}
