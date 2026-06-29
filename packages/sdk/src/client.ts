import {
  Connection,
  Keypair,
  PublicKey,
  type Transaction,
} from "@solana/web3.js";
import {
  buildPaymentMemo,
  createPaymentChallenge,
  type AgentService,
  type PaymentProof,
  type X402Challenge,
} from "@agentgrid/core";
import {
  buildPaymentTransaction,
  DEFAULT_RPC,
  verifyPaymentOnChain,
} from "@agentgrid/core";

export interface AgentGridClientOptions {
  apiBaseUrl: string;
  rpcUrl?: string;
  payer?: Keypair;
}

export interface ServiceCallResult<T = unknown> {
  data: T;
  payment?: PaymentProof;
  service: AgentService;
}

export class AgentGridClient {
  private apiBaseUrl: string;
  private connection: Connection;
  private payer?: Keypair;

  constructor(options: AgentGridClientOptions) {
    this.apiBaseUrl = options.apiBaseUrl.replace(/\/$/, "");
    this.connection = new Connection(options.rpcUrl ?? DEFAULT_RPC, "confirmed");
    this.payer = options.payer;
  }

  async listServices(): Promise<AgentService[]> {
    const res = await fetch(`${this.apiBaseUrl}/registry`);
    if (!res.ok) throw new Error(`Failed to list services: ${res.status}`);
    const data = (await res.json()) as { services: AgentService[] };
    return data.services;
  }

  async getService(id: string): Promise<AgentService | null> {
    const services = await this.listServices();
    return services.find((s) => s.id === id) ?? null;
  }

  async callService<T = unknown>(
    serviceId: string,
    payload: Record<string, unknown>,
  ): Promise<ServiceCallResult<T>> {
    const service = await this.getService(serviceId);
    if (!service) throw new Error(`Service not found: ${serviceId}`);

    const requestId = crypto.randomUUID();
    const url = `${this.apiBaseUrl}${service.endpoint}`;

    const initial = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (initial.status !== 402) {
      if (!initial.ok) {
        throw new Error(`Service call failed: ${initial.status} ${await initial.text()}`);
      }
      return {
        data: (await initial.json()) as T,
        service,
      };
    }

    const challenge = (await initial.json()) as X402Challenge;
    const requirement = challenge.accepts[0];
    if (!requirement) throw new Error("Invalid x402 challenge: no payment options");

    if (!this.payer) {
      throw new Error("Payer keypair required for paid service calls");
    }

    const memo = buildPaymentMemo(service.id, requestId);
    const tx = await buildPaymentTransaction({
      connection: this.connection,
      payer: this.payer.publicKey,
      recipient: new PublicKey(requirement.payTo),
      lamports: Number(requirement.amount),
      memo,
    });

    tx.sign(this.payer);
    const signature = await this.connection.sendRawTransaction(tx.serialize());
    await this.connection.confirmTransaction(signature, "confirmed");

    const proof = await verifyPaymentOnChain({
      connection: this.connection,
      txSignature: signature,
      expectedRecipient: requirement.payTo,
      expectedLamports: Number(requirement.amount),
      expectedMemo: memo,
    });

    if (!proof) throw new Error("Payment verification failed");

    const paid = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Payment": signature,
        "X-Request-Id": requestId,
      },
      body: JSON.stringify(payload),
    });

    if (!paid.ok) {
      throw new Error(`Paid service call failed: ${paid.status} ${await paid.text()}`);
    }

    return {
      data: (await paid.json()) as T,
      payment: proof,
      service,
    };
  }

  buildChallengePreview(service: AgentService, requestId = crypto.randomUUID()): X402Challenge {
    const url = `${this.apiBaseUrl}${service.endpoint}`;
    return createPaymentChallenge(service, url, requestId);
  }
}

export { Keypair, Connection, PublicKey, type Transaction };
