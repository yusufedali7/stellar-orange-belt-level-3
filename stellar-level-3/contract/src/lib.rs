//! StarFund — Soroban Crowdfunding Contract
//!
//! Inter-contract communication: This contract calls the XLM Stellar Asset
//! Contract (SAC) to transfer tokens between accounts, demonstrating
//! cross-contract invocations on the Stellar Soroban platform.
//!
//! Flow:
//!   1. Creator calls `create_campaign` → stores campaign data
//!   2. Backer calls `contribute(id, amount)` → contract calls XLM token.transfer
//!      to move XLM from backer into this contract's custody
//!   3a. If goal reached before deadline, creator calls `withdraw` →
//!       contract calls token.transfer back to creator
//!   3b. If deadline passes without goal, backers call `refund` →
//!       contract returns their XLM

#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short,
    token, Address, Env, Map, String, Symbol,
};

// ── Storage key symbols ────────────────────────────────────────────────────
const CAMPAIGNS: Symbol = symbol_short!("CAMPAIGNS");
const COUNT: Symbol = symbol_short!("COUNT");
const CONTRIBS: Symbol = symbol_short!("CONTRIBS");
const TOKEN: Symbol = symbol_short!("TOKEN");
const ADMIN: Symbol = symbol_short!("ADMIN");

// ── Data types ─────────────────────────────────────────────────────────────
#[contracttype]
#[derive(Clone, Debug)]
pub struct Campaign {
    pub id: u32,
    pub creator: Address,
    pub title: String,
    pub description: String,
    /// Fundraising goal in stroops (1 XLM = 10_000_000 stroops)
    pub goal: i128,
    /// Unix timestamp (seconds) when the campaign expires
    pub deadline: u64,
    /// Total XLM raised so far (in stroops)
    pub raised: i128,
    /// True once funds have been withdrawn by creator
    pub withdrawn: bool,
}

// ── Contract ───────────────────────────────────────────────────────────────
#[contract]
pub struct StarFundContract;

#[contractimpl]
impl StarFundContract {
    // ── Admin ──────────────────────────────────────────────────────────────

    /// One-time initialisation. Sets the admin and the XLM token address.
    /// On Stellar Testnet the native XLM SAC address is:
    /// `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
    pub fn init(env: Env, admin: Address, token_address: Address) {
        admin.require_auth();
        if env.storage().instance().has(&ADMIN) {
            panic!("Already initialized");
        }
        env.storage().instance().set(&ADMIN, &admin);
        env.storage().instance().set(&TOKEN, &token_address);
        env.storage().instance().set(&COUNT, &0u32);

        let campaigns: Map<u32, Campaign> = Map::new(&env);
        env.storage().instance().set(&CAMPAIGNS, &campaigns);

        let contribs: Map<(u32, Address), i128> = Map::new(&env);
        env.storage().instance().set(&CONTRIBS, &contribs);

        env.storage().instance().extend_ttl(500_000, 500_000);
    }

    // ── Campaign management ────────────────────────────────────────────────

    /// Create a new fundraising campaign.
    /// `goal` is in stroops; `deadline` is a Unix timestamp.
    pub fn create_campaign(
        env: Env,
        creator: Address,
        title: String,
        description: String,
        goal: i128,
        deadline: u64,
    ) -> u32 {
        creator.require_auth();

        if goal <= 0 {
            panic!("Goal must be positive");
        }
        if deadline <= env.ledger().timestamp() {
            panic!("Deadline must be in the future");
        }

        let mut count: u32 = env.storage().instance().get(&COUNT).unwrap_or(0);
        let id = count;
        count += 1;

        let campaign = Campaign {
            id,
            creator: creator.clone(),
            title: title.clone(),
            description,
            goal,
            deadline,
            raised: 0,
            withdrawn: false,
        };

        let mut campaigns: Map<u32, Campaign> =
            env.storage().instance().get(&CAMPAIGNS).unwrap();
        campaigns.set(id, campaign);

        env.storage().instance().set(&CAMPAIGNS, &campaigns);
        env.storage().instance().set(&COUNT, &count);
        env.storage().instance().extend_ttl(500_000, 500_000);

        // ── Emit event ─────────────────────────────────────────────────────
        env.events().publish(
            (symbol_short!("campaign"), symbol_short!("created")),
            (id, creator, title, goal, deadline),
        );

        id
    }

    /// Contribute XLM to a campaign.
    ///
    /// ★ INTER-CONTRACT CALL: calls the XLM token contract's `transfer`
    /// function to move `amount` stroops from `contributor` into this
    /// contract's address. The contributor must have authorised this call
    /// (Freighter signs the entire invocation tree).
    pub fn contribute(env: Env, contributor: Address, campaign_id: u32, amount: i128) {
        contributor.require_auth();

        if amount <= 0 {
            panic!("Amount must be positive");
        }

        let mut campaigns: Map<u32, Campaign> =
            env.storage().instance().get(&CAMPAIGNS).unwrap();
        let mut campaign = campaigns
            .get(campaign_id)
            .expect("Campaign not found");

        if env.ledger().timestamp() >= campaign.deadline {
            panic!("Campaign has ended");
        }
        if campaign.withdrawn {
            panic!("Campaign already closed");
        }

        // ── Inter-contract call: transfer XLM from contributor → this contract
        let token_address: Address = env.storage().instance().get(&TOKEN).unwrap();
        let token_client = token::Client::new(&env, &token_address);
        token_client.transfer(
            &contributor,
            &env.current_contract_address(),
            &amount,
        );

        // Update campaign state
        campaign.raised += amount;
        campaigns.set(campaign_id, campaign.clone());
        env.storage().instance().set(&CAMPAIGNS, &campaigns);

        // Track individual contribution
        let mut contribs: Map<(u32, Address), i128> =
            env.storage().instance().get(&CONTRIBS).unwrap();
        let prev = contribs
            .get((campaign_id, contributor.clone()))
            .unwrap_or(0);
        contribs.set((campaign_id, contributor.clone()), prev + amount);
        env.storage().instance().set(&CONTRIBS, &contribs);
        env.storage().instance().extend_ttl(500_000, 500_000);

        // ── Emit contribution event ─────────────────────────────────────────
        env.events().publish(
            (symbol_short!("campaign"), symbol_short!("contrib")),
            (campaign_id, contributor.clone(), amount, campaign.raised),
        );

        // ── Emit goal-reached event if threshold hit ─────────────────────────
        if campaign.raised >= campaign.goal {
            env.events().publish(
                (symbol_short!("campaign"), symbol_short!("goal")),
                (campaign_id, campaign.raised),
            );
        }
    }

    /// Creator withdraws funds after goal is reached.
    ///
    /// ★ INTER-CONTRACT CALL: calls the XLM token contract's `transfer`
    /// to send raised funds from this contract to the creator's wallet.
    pub fn withdraw(env: Env, campaign_id: u32) {
        let mut campaigns: Map<u32, Campaign> =
            env.storage().instance().get(&CAMPAIGNS).unwrap();
        let mut campaign = campaigns
            .get(campaign_id)
            .expect("Campaign not found");

        campaign.creator.require_auth();

        if campaign.withdrawn {
            panic!("Already withdrawn");
        }
        if campaign.raised < campaign.goal {
            panic!("Goal not reached yet");
        }

        campaign.withdrawn = true;
        let amount = campaign.raised;
        let creator = campaign.creator.clone();
        campaigns.set(campaign_id, campaign);
        env.storage().instance().set(&CAMPAIGNS, &campaigns);

        // ── Inter-contract call: transfer XLM from this contract → creator
        let token_address: Address = env.storage().instance().get(&TOKEN).unwrap();
        let token_client = token::Client::new(&env, &token_address);
        token_client.transfer(&env.current_contract_address(), &creator, &amount);

        env.events().publish(
            (symbol_short!("campaign"), symbol_short!("withdraw")),
            (campaign_id, creator, amount),
        );
    }

    /// Backers claim a refund if the deadline passed without hitting the goal.
    ///
    /// ★ INTER-CONTRACT CALL: calls the XLM token contract's `transfer`
    /// to return the backer's contribution from this contract.
    pub fn refund(env: Env, backer: Address, campaign_id: u32) {
        backer.require_auth();

        let campaigns: Map<u32, Campaign> =
            env.storage().instance().get(&CAMPAIGNS).unwrap();
        let campaign = campaigns
            .get(campaign_id)
            .expect("Campaign not found");

        if env.ledger().timestamp() < campaign.deadline {
            panic!("Campaign has not ended yet");
        }
        if campaign.raised >= campaign.goal {
            panic!("Goal was reached — no refunds");
        }

        let mut contribs: Map<(u32, Address), i128> =
            env.storage().instance().get(&CONTRIBS).unwrap();
        let amount = contribs
            .get((campaign_id, backer.clone()))
            .expect("No contribution found");

        if amount == 0 {
            panic!("Nothing to refund");
        }

        // Clear contribution before transfer (re-entrancy guard)
        contribs.set((campaign_id, backer.clone()), 0i128);
        env.storage().instance().set(&CONTRIBS, &contribs);

        // ── Inter-contract call: return XLM from this contract → backer
        let token_address: Address = env.storage().instance().get(&TOKEN).unwrap();
        let token_client = token::Client::new(&env, &token_address);
        token_client.transfer(&env.current_contract_address(), &backer, &amount);

        env.events().publish(
            (symbol_short!("campaign"), symbol_short!("refund")),
            (campaign_id, backer, amount),
        );
    }

    // ── Read-only queries ──────────────────────────────────────────────────

    pub fn get_campaign(env: Env, campaign_id: u32) -> Campaign {
        let campaigns: Map<u32, Campaign> =
            env.storage().instance().get(&CAMPAIGNS).unwrap();
        campaigns.get(campaign_id).expect("Campaign not found")
    }

    pub fn get_campaign_count(env: Env) -> u32 {
        env.storage().instance().get(&COUNT).unwrap_or(0)
    }

    pub fn get_contribution(env: Env, campaign_id: u32, backer: Address) -> i128 {
        let contribs: Map<(u32, Address), i128> =
            env.storage().instance().get(&CONTRIBS).unwrap();
        contribs.get((campaign_id, backer)).unwrap_or(0)
    }

    pub fn get_token(env: Env) -> Address {
        env.storage().instance().get(&TOKEN).unwrap()
    }
}

// ── Tests ──────────────────────────────────────────────────────────────────
#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, Ledger as _},
        Env, String,
    };
    use soroban_sdk::token::{
        StellarAssetClient as TokenAdminClient,
        Client as TokenClient,
    };

    /// Sets up a test environment with a native token and funded accounts.
    fn setup() -> (Env, Address, Address, Address, Address) {
        let env = Env::default();
        env.mock_all_auths();

        // Deploy a test token (simulates XLM SAC)
        let token_id = env.register_stellar_asset_contract_v2(Address::generate(&env));
        let token_address = token_id.address();

        let admin = Address::generate(&env);
        let creator = Address::generate(&env);
        let backer = Address::generate(&env);

        // Mint 1000 XLM (10^10 stroops) to the backer
        TokenAdminClient::new(&env, &token_address)
            .mint(&backer, &10_000_000_000i128);

        (env, token_address, admin, creator, backer)
    }

    fn deploy_and_init(env: &Env, admin: &Address, token: &Address) -> Address {
        let contract_id = env.register(StarFundContract, ());
        let client = StarFundContractClient::new(env, &contract_id);
        client.init(admin, token);
        contract_id
    }

    // ── Test 1: Campaign creation ──────────────────────────────────────────
    #[test]
    fn test_create_campaign() {
        let (env, token, admin, creator, _backer) = setup();
        let contract_id = deploy_and_init(&env, &admin, &token);
        let client = StarFundContractClient::new(&env, &contract_id);

        let future = env.ledger().timestamp() + 86_400; // 24h from now
        let id = client.create_campaign(
            &creator,
            &String::from_str(&env, "Build a Stellar dApp"),
            &String::from_str(&env, "Fund our open-source project"),
            &1_000_000_000i128, // 100 XLM goal
            &future,
        );

        assert_eq!(id, 0);
        assert_eq!(client.get_campaign_count(), 1);

        let campaign = client.get_campaign(&0);
        assert_eq!(campaign.raised, 0);
        assert!(!campaign.withdrawn);
        assert_eq!(campaign.goal, 1_000_000_000i128);
    }

    // ── Test 2: Contribution + inter-contract token transfer ───────────────
    #[test]
    fn test_contribute_and_track() {
        let (env, token, admin, creator, backer) = setup();
        let contract_id = deploy_and_init(&env, &admin, &token);
        let client = StarFundContractClient::new(&env, &contract_id);

        let future = env.ledger().timestamp() + 86_400;
        client.create_campaign(
            &creator,
            &String::from_str(&env, "Open Source Fund"),
            &String::from_str(&env, "Build cool stuff"),
            &500_000_000i128, // 50 XLM goal
            &future,
        );

        // Backer contributes 20 XLM
        client.contribute(&backer, &0, &200_000_000i128);

        let campaign = client.get_campaign(&0);
        assert_eq!(campaign.raised, 200_000_000i128);

        let contrib = client.get_contribution(&0, &backer);
        assert_eq!(contrib, 200_000_000i128);

        // Token was transferred into contract
        let token_client = TokenClient::new(&env, &token);
        let contract_balance = token_client.balance(&contract_id);
        assert_eq!(contract_balance, 200_000_000i128);
    }

    // ── Test 3: Full lifecycle — contribute, reach goal, withdraw ──────────
    #[test]
    fn test_full_lifecycle_withdraw() {
        let (env, token, admin, creator, backer) = setup();
        let contract_id = deploy_and_init(&env, &admin, &token);
        let client = StarFundContractClient::new(&env, &contract_id);

        let future = env.ledger().timestamp() + 86_400;
        client.create_campaign(
            &creator,
            &String::from_str(&env, "Stellar NFT Platform"),
            &String::from_str(&env, "Mint NFTs on Soroban"),
            &300_000_000i128, // 30 XLM goal
            &future,
        );

        // Contribute enough to reach the goal
        client.contribute(&backer, &0, &300_000_000i128);

        let campaign = client.get_campaign(&0);
        assert!(campaign.raised >= campaign.goal);

        // Creator withdraws
        client.withdraw(&0);

        let campaign_after = client.get_campaign(&0);
        assert!(campaign_after.withdrawn);

        // Creator received the funds
        let token_client = TokenClient::new(&env, &token);
        let creator_balance = token_client.balance(&creator);
        assert_eq!(creator_balance, 300_000_000i128);
    }

    // ── Test 4: Refund after failed campaign ───────────────────────────────
    #[test]
    fn test_refund_after_deadline() {
        let (env, token, admin, creator, backer) = setup();
        let contract_id = deploy_and_init(&env, &admin, &token);
        let client = StarFundContractClient::new(&env, &contract_id);

        // Set deadline 1 second in the future
        let deadline = env.ledger().timestamp() + 1;
        client.create_campaign(
            &creator,
            &String::from_str(&env, "Doomed Campaign"),
            &String::from_str(&env, "Won't reach goal"),
            &1_000_000_000i128, // 100 XLM goal
            &deadline,
        );

        client.contribute(&backer, &0, &50_000_000i128); // 5 XLM only

        // Advance time past the deadline
        env.ledger().with_mut(|li| {
            li.timestamp = deadline + 1;
        });

        let token_client = TokenClient::new(&env, &token);
        let balance_before = token_client.balance(&backer);

        client.refund(&backer, &0);

        let balance_after = token_client.balance(&backer);
        // Backer got 5 XLM back
        assert_eq!(balance_after - balance_before, 50_000_000i128);
    }

    // ── Test 5: Reject double-withdrawal ───────────────────────────────────
    #[test]
    #[should_panic(expected = "Already withdrawn")]
    fn test_double_withdraw_rejected() {
        let (env, token, admin, creator, backer) = setup();
        let contract_id = deploy_and_init(&env, &admin, &token);
        let client = StarFundContractClient::new(&env, &contract_id);

        let future = env.ledger().timestamp() + 86_400;
        client.create_campaign(
            &creator,
            &String::from_str(&env, "Test Campaign"),
            &String::from_str(&env, "desc"),
            &100_000_000i128,
            &future,
        );
        client.contribute(&backer, &0, &100_000_000i128);
        client.withdraw(&0);
        client.withdraw(&0); // Should panic
    }
}
