/**
 * PollRegistry Soroban helpers (inter-contract poll creation).
 */
import {
  rpc,
  Contract,
  TransactionBuilder,
  Networks,
  BASE_FEE,
  nativeToScVal,
  scValToNative,
  Address,
} from "@stellar/stellar-sdk";
import { RPC_URL, NETWORK_PASSPHRASE } from "./contract";

export const REGISTRY_ID =
  import.meta.env.VITE_REGISTRY_CONTRACT_ID || "PLACEHOLDER_REGISTRY_ID";

const rpcServer = new rpc.Server(RPC_URL, { allowHttp: false });

export interface PollSummary {
  id: number;
  address: string;
  question: string;
}

async function simulate<T>(
  callerAddress: string,
  op: ReturnType<Contract["call"]>,
): Promise<T> {
  const account = await rpcServer.getAccount(callerAddress);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(op)
    .setTimeout(30)
    .build();

  const sim = await rpcServer.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Registry read error: ${sim.error}`);
  }
  return scValToNative(sim.result!.retval) as T;
}

export async function fetchPollCount(callerAddress: string): Promise<number> {
  const contract = new Contract(REGISTRY_ID);
  return simulate<number>(callerAddress, contract.call("get_poll_count"));
}

export async function fetchPollAddress(
  callerAddress: string,
  pollId: number,
): Promise<string> {
  const contract = new Contract(REGISTRY_ID);
  const addr = await simulate<Address>(
    callerAddress,
    contract.call("get_poll_address", nativeToScVal(pollId, { type: "u32" })),
  );
  return typeof addr === "string" ? addr : Address.fromScVal(addr as never).toString();
}

export async function fetchPollQuestion(
  callerAddress: string,
  pollAddress: string,
): Promise<string> {
  const contract = new Contract(pollAddress);
  return simulate<string>(callerAddress, contract.call("get_question"));
}

export async function fetchAllPolls(
  callerAddress: string,
): Promise<PollSummary[]> {
  const count = await fetchPollCount(callerAddress);
  const polls: PollSummary[] = [];

  for (let id = 1; id <= count; id++) {
    const address = await fetchPollAddress(callerAddress, id);
    const question = await fetchPollQuestion(callerAddress, address);
    polls.push({ id, address, question });
  }
  return polls;
}

export async function buildCreatePollTx(
  creatorAddress: string,
  question: string,
): Promise<string> {
  const contract = new Contract(REGISTRY_ID);
  const account = await rpcServer.getAccount(creatorAddress);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "create_poll",
        nativeToScVal(creatorAddress, { type: "address" }),
        nativeToScVal(question, { type: "string" }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await rpcServer.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Create poll simulation failed: ${sim.error}`);
  }
  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

export async function submitSignedTx(
  signedXdr: string,
): Promise<{ hash: string }> {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const response = await rpcServer.sendTransaction(tx);
  if (response.status === "ERROR") {
    throw new Error(`Submit failed: ${JSON.stringify(response.errorResult)}`);
  }

  let getResponse = await rpcServer.getTransaction(response.hash);
  let attempts = 0;
  while (
    getResponse.status === rpc.Api.GetTransactionStatus.NOT_FOUND &&
    attempts < 15
  ) {
    await new Promise((r) => setTimeout(r, 2000));
    getResponse = await rpcServer.getTransaction(response.hash);
    attempts++;
  }

  if (getResponse.status === rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error("Transaction was rejected by the network.");
  }

  return { hash: response.hash };
}

export function isRegistryConfigured(): boolean {
  return (
    !!import.meta.env.VITE_REGISTRY_CONTRACT_ID &&
    import.meta.env.VITE_REGISTRY_CONTRACT_ID !== "PLACEHOLDER_REGISTRY_ID"
  );
}
