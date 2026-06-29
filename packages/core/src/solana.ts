import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";
import {
  buildPaymentMemo,
  parsePaymentMemo,
  type PaymentProof,
} from "./types.js";

export const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

export const DEFAULT_RPC = "https://api.devnet.solana.com";

export function createMemoInstruction(memo: string, signer: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    keys: [{ pubkey: signer, isSigner: true, isWritable: true }],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memo, "utf8"),
  });
}

export async function buildPaymentTransaction(params: {
  connection: Connection;
  payer: PublicKey;
  recipient: PublicKey;
  lamports: number;
  memo: string;
}): Promise<Transaction> {
  const { blockhash } = await params.connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: params.payer,
  });

  tx.add(
    SystemProgram.transfer({
      fromPubkey: params.payer,
      toPubkey: params.recipient,
      lamports: params.lamports,
    }),
    createMemoInstruction(params.memo, params.payer),
  );

  return tx;
}

export function extractMemoFromTransaction(
  tx: ParsedTransactionWithMeta | null,
): string | null {
  if (!tx?.meta?.logMessages) return null;

  for (const log of tx.meta.logMessages) {
    const match = log.match(/^Program log: Memo \(len \d+\): "(.+)"$/);
    if (match?.[1]) return match[1];
  }

  return null;
}

export function extractTransferFromTransaction(
  tx: ParsedTransactionWithMeta | null,
  recipient: PublicKey,
): { payer: PublicKey; lamports: number } | null {
  if (!tx?.transaction.message.accountKeys || !tx.meta) return null;

  const accountKeys = tx.transaction.message.accountKeys.map((k) =>
    typeof k === "string" ? new PublicKey(k) : k.pubkey,
  );
  const recipientIndex = accountKeys.findIndex((k) => k.equals(recipient));
  if (recipientIndex < 0) return null;

  const pre = tx.meta.preBalances[recipientIndex] ?? 0;
  const post = tx.meta.postBalances[recipientIndex] ?? 0;
  const lamports = post - pre;
  if (lamports <= 0) return null;

  const payer = accountKeys[0];
  if (!payer) return null;

  return { payer, lamports };
}

export async function verifyPaymentOnChain(params: {
  connection: Connection;
  txSignature: string;
  expectedRecipient: string;
  expectedLamports: number;
  expectedMemo: string;
}): Promise<PaymentProof | null> {
  const tx = await params.connection.getParsedTransaction(params.txSignature, {
    maxSupportedTransactionVersion: 0,
    commitment: "confirmed",
  });

  if (!tx) return null;

  const recipient = new PublicKey(params.expectedRecipient);
  const transfer = extractTransferFromTransaction(tx, recipient);
  const memo = extractMemoFromTransaction(tx);

  if (!transfer || !memo) return null;
  if (memo !== params.expectedMemo) return null;
  if (transfer.lamports < params.expectedLamports) return null;

  return {
    txSignature: params.txSignature,
    payer: transfer.payer.toBase58(),
    amountLamports: transfer.lamports,
    memo,
    verifiedAt: new Date().toISOString(),
  };
}

export async function registerServiceOnChain(params: {
  connection: Connection;
  payer: PublicKey;
  serviceId: string;
}): Promise<string> {
  const memo = `${buildPaymentMemo(params.serviceId, "registry")}`;
  const tx = await buildPaymentTransaction({
    connection: params.connection,
    payer: params.payer,
    recipient: params.payer,
    lamports: 1,
    memo,
  });

  return tx.serialize({ requireAllSignatures: false }).toString("base64");
}

export { buildPaymentMemo, parsePaymentMemo, LAMPORTS_PER_SOL };
