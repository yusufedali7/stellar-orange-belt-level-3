#![no_std]
use soroban_sdk::{
    contract, contractimpl, symbol_short, vec, Address, BytesN, Env, IntoVal, Map, String, Symbol,
    Val, Vec,
};

const ADMIN: Symbol = symbol_short!("ADMIN");
const POLL_COUNT: Symbol = symbol_short!("P_COUNT");
const POLL_WASM: Symbol = symbol_short!("P_WASM");
const POLLS: Symbol = symbol_short!("POLLS");

#[contract]
pub struct PollRegistry;

#[contractimpl]
impl PollRegistry {
    /// Store poll WASM hash and admin. Must be called once after deploy.
    pub fn init(env: Env, admin: Address, poll_wasm_hash: BytesN<32>) {
        admin.require_auth();
        if env.storage().instance().has(&ADMIN) {
            panic!("Registry already initialized");
        }
        env.storage().instance().set(&ADMIN, &admin);
        env.storage().instance().set(&POLL_WASM, &poll_wasm_hash);
        env.storage().instance().set(&POLL_COUNT, &0u32);

        let polls: Map<u32, Address> = Map::new(&env);
        env.storage().instance().set(&POLLS, &polls);
        env.storage().instance().extend_ttl(100_000, 100_000);
    }

    /// Deploy a new poll contract via stored WASM and initialize it (inter-contract call).
    pub fn create_poll(env: Env, creator: Address, question: String) -> u32 {
        creator.require_auth();

        let wasm_hash: BytesN<32> = env
            .storage()
            .instance()
            .get(&POLL_WASM)
            .expect("Poll WASM hash not configured");

        let mut count: u32 = env.storage().instance().get(&POLL_COUNT).unwrap_or(0);
        count += 1;

        let salt = poll_salt(&env, count);
        let poll_address = env
            .deployer()
            .with_current_contract(salt)
            .deploy(wasm_hash);

        invoke_poll_init(&env, &poll_address, question.clone());

        let mut polls: Map<u32, Address> = env
            .storage()
            .instance()
            .get(&POLLS)
            .unwrap_or_else(|| Map::new(&env));
        polls.set(count, poll_address.clone());
        env.storage().instance().set(&POLLS, &polls);
        env.storage().instance().set(&POLL_COUNT, &count);
        env.storage().instance().extend_ttl(100_000, 100_000);

        env.events()
            .publish((symbol_short!("created"), count), poll_address);

        count
    }

    pub fn get_poll_count(env: Env) -> u32 {
        env.storage().instance().get(&POLL_COUNT).unwrap_or(0)
    }

    pub fn get_poll_address(env: Env, poll_id: u32) -> Address {
        let polls: Map<u32, Address> = env
            .storage()
            .instance()
            .get(&POLLS)
            .unwrap_or_else(|| Map::new(&env));
        polls
            .get(poll_id)
            .unwrap_or_else(|| panic!("Poll not found"))
    }

    pub fn get_admin(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&ADMIN)
            .expect("Registry not initialized")
    }
}

fn poll_salt(env: &Env, poll_id: u32) -> BytesN<32> {
    let mut bytes = [0u8; 32];
    bytes[0..4].copy_from_slice(&poll_id.to_be_bytes());
    bytes[4..8].copy_from_slice(b"POLL");
    BytesN::from_array(env, &bytes)
}

fn invoke_poll_init(env: &Env, poll_address: &Address, question: String) {
    let mut args: Vec<Val> = vec![env];
    args.push_back(question.into_val(env));
    env.invoke_contract::<()>(poll_address, &symbol_short!("init"), args);
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};
    use stellar_poll::{PollContract, PollContractClient};

    #[test]
    fn test_registry_init_and_count() {
        let env = Env::default();
        env.mock_all_auths();
        let registry_id = env.register(PollRegistry, ());
        let client = PollRegistryClient::new(&env, &registry_id);
        let admin = Address::generate(&env);
        let wasm_hash = BytesN::from_array(&env, &[7u8; 32]);

        client.init(&admin, &wasm_hash);
        assert_eq!(client.get_poll_count(), 0);
        assert_eq!(client.get_admin(), admin);
    }

    #[test]
    fn test_create_poll_deploys_and_registers() {
        let env = Env::default();
        env.mock_all_auths();

        let poll_wasm =
            include_bytes!("../../poll/target/wasm32-unknown-unknown/release/stellar_poll.wasm");
        let poll_hash = env.deployer().upload_contract_wasm(poll_wasm);

        let registry_id = env.register(PollRegistry, ());
        let client = PollRegistryClient::new(&env, &registry_id);
        let admin = Address::generate(&env);

        client.init(&admin, &poll_hash);
        let poll_id = client.create_poll(
            &admin,
            &String::from_str(&env, "Which chain wins?"),
        );

        assert_eq!(poll_id, 1);
        assert_eq!(client.get_poll_count(), 1);

        let poll_addr = client.get_poll_address(&1);
        let poll_client = PollContractClient::new(&env, &poll_addr);
        assert_eq!(
            poll_client.get_question(),
            String::from_str(&env, "Which chain wins?")
        );
        assert_eq!(poll_client.get_results(), (0, 0));

        let _ = PollContract;
    }
}
