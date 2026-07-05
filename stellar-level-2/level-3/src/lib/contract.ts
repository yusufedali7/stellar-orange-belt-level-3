/**
 * Soroban poll contract helpers.
 */
import {
  rpc,
  Contract,
  TransactionBuilder,
  Networks,
  BASE_FEE,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";

export const CONTRACT_ID =
  import.meta.env.VITE_CONTRACT_ID || "PLACEHOLDER_CONTRACT_ID";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

const rpcServer = new rpc.Server(RPC_URL, { allowHttp: false });

export interface PollResults {
  votesA: number;
  votesB: number;
  question: string;
  total: number;
  percentA: number;
  percentB: number;
}

export function isPollConfigured(contractId = CONTRACT_ID): boolean {
  return !!contractId && contractId !== "PLACEHOLDER_CONTRACT_ID";
}

async function simulateRead<T>(
  callerAddress: string,
  contractId: string,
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
    throw new Error(`Contract read error: ${sim.error}`);
  }
  return scValToNative(sim.result!.retval) as T;
}

export async function fetchPollResults(
  callerAddress: string,
  contractId = CONTRACT_ID,
): Promise<PollResults> {
  const contract = new Contract(contractId);

  const [votesA, votesB] = await simulateRead<[number, number]>(
    callerAddress,
    contractId,
    contract.call("get_results"),
  );

  const question = await simulateRead<string>(
    callerAddress,
    contractId,
    contract.call("get_question"),
  );

  const total = votesA + votesB;
  return {
    votesA,
    votesB,
    question,
    total,
    percentA: total === 0 ? 50 : Math.round((votesA / total) * 100),
    percentB: total === 0 ? 50 : Math.round((votesB / total) * 100),
  };
}

export async function fetchHasVoted(
  callerAddress: string,
  voterAddress: string,
  contractId = CONTRACT_ID,
): Promise<boolean> {
  const contract = new Contract(contractId);
  return simulateRead<boolean>(
    callerAddress,
    contractId,
    contract.call(
      "has_voted",
      nativeToScVal(voterAddress, { type: "address" }),
    ),
  );
}

export async function buildVoteTx(
  voterAddress: string,
  option: 0 | 1,
  contractId = CONTRACT_ID,
): Promise<string> {
  const contract = new Contract(contractId);
  const account = await rpcServer.getAccount(voterAddress);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "vote",
        nativeToScVal(voterAddress, { type: "address" }),
        nativeToScVal(option, { type: "u32" }),
      ),
    )
    .setTimeout(30)
    .build();

  const sim = await rpcServer.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const detail = (sim as rpc.Api.SimulateTransactionErrorResponse).error;
    if (detail?.includes("already voted") || detail?.includes("1")) {
      throw new Error("ALREADY_VOTED");
    }
    throw new Error(`Simulation failed: ${detail}`);
  }

  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

export async function submitVoteTx(
  signedXdr: string,
): Promise<{ hash: string; status: string }> {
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

  return {
    hash: response.hash,
    status: getResponse.status,
  };
}

export function explorerTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

export function explorerContractUrl(contractId: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}
