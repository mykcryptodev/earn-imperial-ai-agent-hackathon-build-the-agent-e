import { randomUUID } from "node:crypto";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  Connection,
  Keypair,
  PublicKey,
} from "@solana/web3.js";
import {
  DEMO_SERVICES,
  buildPaymentMemo,
  createPaymentChallenge,
  lamportsToSol,
  type AgentService,
  type PaymentProof,
} from "@agentgrid/core";
import {
  DEFAULT_RPC,
  verifyPaymentOnChain,
} from "@agentgrid/core";

const app = new Hono();
const connection = new Connection(process.env.SOLANA_RPC_URL ?? DEFAULT_RPC, "confirmed");

const treasury = Keypair.generate();
const services: AgentService[] = DEMO_SERVICES.map((service: AgentService) => ({
  ...service,
  merchantWallet: treasury.publicKey.toBase58(),
}));

const verifiedPayments = new Map<string, PaymentProof>();

app.use(
  "*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "X-Payment", "X-Request-Id"],
  }),
);

app.get("/", (c) =>
  c.json({
    name: "AgentGrid API",
    version: "1.0.0",
    description: "Agent economy marketplace with x402 micropayments on Solana devnet",
    treasury: treasury.publicKey.toBase58(),
    endpoints: {
      registry: "/registry",
      stats: "/stats",
      services: services.map((s) => s.endpoint),
    },
  }),
);

app.get("/health", (c) => c.json({ ok: true, network: "solana-devnet" }));

app.get("/registry", (c) => c.json({ services, count: services.length }));

app.get("/stats", (c) => {
  const totalVolume = [...verifiedPayments.values()].reduce(
    (sum, p) => sum + p.amountLamports,
    0,
  );

  return c.json({
    servicesListed: services.length,
    paymentsVerified: verifiedPayments.size,
    totalVolumeLamports: totalVolume,
    totalVolumeSol: lamportsToSol(totalVolume),
    treasury: treasury.publicKey.toBase58(),
  });
});

app.post("/registry", async (c) => {
  const body = await c.req.json<{
    name: string;
    description: string;
    category: AgentService["category"];
    endpoint: string;
    priceLamports: number;
  }>();

  const service: AgentService = {
    id: randomUUID(),
    name: body.name,
    description: body.description,
    category: body.category,
    endpoint: body.endpoint.startsWith("/") ? body.endpoint : `/${body.endpoint}`,
    priceLamports: body.priceLamports,
    merchantWallet: treasury.publicKey.toBase58(),
    rating: 5,
    totalSales: 0,
    createdAt: new Date().toISOString(),
  };

  services.push(service);
  return c.json({ service }, 201);
});

function findServiceByEndpoint(path: string): AgentService | undefined {
  return services.find((s) => s.endpoint === path);
}

async function requirePayment(
  c: { req: { header: (name: string) => string | undefined }; json: (data: unknown, status?: number) => Response },
  service: AgentService,
) {
  const paymentSig = c.req.header("X-Payment");
  const requestId = c.req.header("X-Request-Id") ?? randomUUID();
  const memo = buildPaymentMemo(service.id, requestId);

  if (!paymentSig) {
    const challenge = createPaymentChallenge(
      service,
      `${c.req.header("host") ? `http://${c.req.header("host")}` : "http://localhost:8787"}${service.endpoint}`,
      requestId,
    );
    return c.json(challenge, 402);
  }

  const cached = verifiedPayments.get(paymentSig);
  if (cached) return cached;

  const proof = await verifyPaymentOnChain({
    connection,
    txSignature: paymentSig,
    expectedRecipient: service.merchantWallet,
    expectedLamports: service.priceLamports,
    expectedMemo: memo,
  });

  if (!proof) {
    return c.json({ error: "Invalid or unconfirmed payment" }, 402);
  }

  verifiedPayments.set(paymentSig, proof);
  service.totalSales += 1;
  return proof;
}

app.post("/services/sentiment", async (c) => {
  const service = findServiceByEndpoint("/services/sentiment");
  if (!service) return c.json({ error: "Service unavailable" }, 503);

  const payment = await requirePayment(c, service);
  if (payment instanceof Response) return payment;

  const { text } = await c.req.json<{ text: string }>();
  const lower = (text ?? "").toLowerCase();
  const positive = ["good", "great", "love", "excellent", "happy", "amazing"].some((w) =>
    lower.includes(w),
  );
  const negative = ["bad", "hate", "terrible", "awful", "sad", "poor"].some((w) =>
    lower.includes(w),
  );

  const score = positive ? 0.82 : negative ? -0.74 : 0.05;
  const label = score > 0.3 ? "positive" : score < -0.3 ? "negative" : "neutral";

  return c.json({
    sentiment: { score, label },
    summary: `${label} tone detected`,
    paymentTx: payment.txSignature,
    costLamports: service.priceLamports,
  });
});

app.post("/services/translate", async (c) => {
  const service = findServiceByEndpoint("/services/translate");
  if (!service) return c.json({ error: "Service unavailable" }, 503);

  const payment = await requirePayment(c, service);
  if (payment instanceof Response) return payment;

  const { text, targetLang = "es" } = await c.req.json<{ text: string; targetLang?: string }>();

  return c.json({
    translatedText: `[${targetLang}] ${text}`,
    sourceLang: "auto",
    targetLang,
    paymentTx: payment.txSignature,
    costLamports: service.priceLamports,
  });
});

app.post("/services/verify-url", async (c) => {
  const service = findServiceByEndpoint("/services/verify-url");
  if (!service) return c.json({ error: "Service unavailable" }, 503);

  const payment = await requirePayment(c, service);
  if (payment instanceof Response) return payment;

  const { url } = await c.req.json<{ url: string }>();
  const suspicious = /login|verify|free|gift|crypto-airdrop/i.test(url ?? "");

  return c.json({
    url,
    safe: !suspicious,
    riskScore: suspicious ? 0.91 : 0.08,
    signals: suspicious ? ["phishing_keywords", "unverified_domain"] : ["clean_reputation"],
    paymentTx: payment.txSignature,
    costLamports: service.priceLamports,
  });
});

app.post("/services/summarize", async (c) => {
  const service = findServiceByEndpoint("/services/summarize");
  if (!service) return c.json({ error: "Service unavailable" }, 503);

  const payment = await requirePayment(c, service);
  if (payment instanceof Response) return payment;

  const { text } = await c.req.json<{ text: string }>();
  const words = (text ?? "").split(/\s+/).filter(Boolean);
  const preview = words.slice(0, 12).join(" ");

  return c.json({
    summary: [
      `Document covers ${words.length} words`,
      `Opening theme: ${preview}...`,
      "Key takeaway: structured agent-readable summary generated",
    ],
    wordCount: words.length,
    paymentTx: payment.txSignature,
    costLamports: service.priceLamports,
  });
});

app.get("/payments/:signature", async (c) => {
  const sig = c.req.param("signature");
  const cached = verifiedPayments.get(sig);
  if (cached) return c.json(cached);

  return c.json({ error: "Payment not found" }, 404);
});

const port = Number(process.env.PORT ?? 8787);

console.log(`AgentGrid API listening on http://localhost:${port}`);
console.log(`Treasury wallet (devnet): ${treasury.publicKey.toBase58()}`);

serve({ fetch: app.fetch, port });

export { app, treasury, services };
