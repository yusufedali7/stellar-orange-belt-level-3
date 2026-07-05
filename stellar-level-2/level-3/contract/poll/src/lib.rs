#![no_std]
use soroban_sdk::{
    contract, contractimpl, symbol_short, Address, Env, Map, String, Symbol,
};

const VOTES_A: Symbol = symbol_short!("VOTES_A");
const VOTES_B: Symbol = symbol_short!("VOTES_B");
const QUESTION: Symbol = symbol_short!("QUESTION");
const VOTERS: Symbol = symbol_short!("VOTERS");

#[contract]
pub struct PollContract;

#[contractimpl]
impl PollContract {
    /// Initialize the poll with a question. Can only be called once.
    pub fn init(env: Env, question: String) {
        if env.storage().instance().has(&QUESTION) {
            panic!("Poll already initialized");
        }
        env.storage().instance().set(&QUESTION, &question);
        env.storage().instance().set(&VOTES_A, &0u32);
        env.storage().instance().set(&VOTES_B, &0u32);

        let voters: Map<Address, bool> = Map::new(&env);
        env.storage().instance().set(&VOTERS, &voters);
        env.storage().instance().extend_ttl(100_000, 100_000);
    }

    /// Vote for option A (0) or B (1). Each address can only vote once.
    pub fn vote(env: Env, voter: Address, option: u32) -> Result<(), u32> {
        voter.require_auth();

        let mut voters: Map<Address, bool> = env
            .storage()
            .instance()
            .get(&VOTERS)
            .unwrap_or_else(|| Map::new(&env));

        if voters.get(voter.clone()).unwrap_or(false) {
            return Err(1u32);
        }

        if option == 0 {
            let current: u32 = env.storage().instance().get(&VOTES_A).unwrap_or(0);
            env.storage().instance().set(&VOTES_A, &(current + 1));
        } else if option == 1 {
            let current: u32 = env.storage().instance().get(&VOTES_B).unwrap_or(0);
            env.storage().instance().set(&VOTES_B, &(current + 1));
        } else {
            return Err(2u32);
        }

        voters.set(voter, true);
        env.storage().instance().set(&VOTERS, &voters);

        env.events().publish((symbol_short!("voted"), option), true);
        env.storage().instance().extend_ttl(100_000, 100_000);
        Ok(())
    }

    pub fn get_results(env: Env) -> (u32, u32) {
        let a: u32 = env.storage().instance().get(&VOTES_A).unwrap_or(0);
        let b: u32 = env.storage().instance().get(&VOTES_B).unwrap_or(0);
        (a, b)
    }

    pub fn get_question(env: Env) -> String {
        env.storage()
            .instance()
            .get(&QUESTION)
            .unwrap_or_else(|| String::from_str(&env, "No question set"))
    }

    pub fn has_voted(env: Env, voter: Address) -> bool {
        let voters: Map<Address, bool> = env
            .storage()
            .instance()
            .get(&VOTERS)
            .unwrap_or_else(|| Map::new(&env));
        voters.get(voter).unwrap_or(false)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    fn setup(env: &Env) -> Address {
        let contract_id = env.register(PollContract, ());
        contract_id
    }

    #[test]
    fn test_init_sets_question() {
        let env = Env::default();
        let contract_id = setup(&env);
        let client = PollContractClient::new(&env, &contract_id);

        client.init(&String::from_str(&env, "Stellar or Ethereum?"));
        assert_eq!(
            client.get_question(),
            String::from_str(&env, "Stellar or Ethereum?")
        );
        assert_eq!(client.get_results(), (0, 0));
    }

    #[test]
    fn test_vote_increments_count() {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = setup(&env);
        let client = PollContractClient::new(&env, &contract_id);
        let voter = Address::generate(&env);

        client.init(&String::from_str(&env, "Pick one"));
        client.vote(&voter, &0u32);
        assert_eq!(client.get_results(), (1, 0));
        assert!(client.has_voted(&voter));
    }

    #[test]
    fn test_double_vote_returns_error() {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = setup(&env);
        let client = PollContractClient::new(&env, &contract_id);
        let voter = Address::generate(&env);

        client.init(&String::from_str(&env, "Pick one"));
        client.vote(&voter, &1u32);
        let second = client.try_vote(&voter, &1u32);
        assert_eq!(second, Err(Ok(1u32)));
    }

    #[test]
    fn test_invalid_option_returns_error() {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = setup(&env);
        let client = PollContractClient::new(&env, &contract_id);
        let voter = Address::generate(&env);

        client.init(&String::from_str(&env, "Pick one"));
        let result = client.try_vote(&voter, &9u32);
        assert_eq!(result, Err(Ok(2u32)));
    }
}
