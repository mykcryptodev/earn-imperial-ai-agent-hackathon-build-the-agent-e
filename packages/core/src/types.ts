export type ServiceCategory =
  | "data"
  | "compute"
  | "analysis"
  | "translation"
  | "verification";

export interface AgentService {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  endpoint: string;
  priceLamports: number;
  merchantWallet: string;
  rating: number;
  totalSales: number;
  createdAt: string;
}

export interface PaymentRequirement {
  scheme: "exact";
  network: "solana-devnet";
  asset: "SOL";
  amount: string;
  payTo: string;
  resource: string;
  memo: string;
  expiresAt: string;
}

export interface X402Challenge {
  status: 402;
  message: string;
  accepts: PaymentRequirement[];
}

export interface PaymentProof {
  txSignature: string;
  payer: string;
  amountLamports: number;
  memo: string;
  verifiedAt: string;
}

export interface RegistryEntry {
  type: "agentgrid:service:v1";
  service: AgentService;
  signature?: string;
}

export const REGISTRY_MEMO_PREFIX = "agentgrid:service:v1:";

export const DEMO_SERVICES: AgentService[] = [
  {
    id: "sentiment-v1",
    name: "Sentiment Analyzer",
    description: "Returns sentiment score and summary for any text input.",
    category: "analysis",
    endpoint: "/services/sentiment",
    priceLamports: 10_000,
    merchantWallet: "DemoMerchant1111111111111111111111111111111",
    rating: 4.8,
    totalSales: 142,
    createdAt: new Date().toISOString(),
  },
  {
    id: "translate-v1",
    name: "Fast Translator",
    description: "Translates text between 40+ languages with context awareness.",
    category: "translation",
    endpoint: "/services/translate",
    priceLamports: 15_000,
    merchantWallet: "DemoMerchant2222222222222222222222222222222",
    rating: 4.6,
    totalSales: 89,
    createdAt: new Date().toISOString(),
  },
  {
    id: "verify-v1",
    name: "URL Safety Check",
    description: "Checks URLs for phishing, malware, and reputation signals.",
    category: "verification",
    endpoint: "/services/verify-url",
    priceLamports: 8_000,
    merchantWallet: "DemoMerchant3333333333333333333333333333333",
    rating: 4.9,
    totalSales: 256,
    createdAt: new Date().toISOString(),
  },
  {
    id: "summarize-v1",
    name: "Document Summarizer",
    description: "Condenses long documents into structured bullet summaries.",
    category: "analysis",
    endpoint: "/services/summarize",
    priceLamports: 20_000,
    merchantWallet: "DemoMerchant4444444444444444444444444444444",
    rating: 4.7,
    totalSales: 67,
    createdAt: new Date().toISOString(),
  },
];

export function lamportsToSol(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(6);
}

export function solToLamports(sol: number): number {
  return Math.round(sol * 1_000_000_000);
}

export function buildPaymentMemo(serviceId: string, requestId: string): string {
  return `${REGISTRY_MEMO_PREFIX}${serviceId}:${requestId}`;
}

export function parsePaymentMemo(memo: string): { serviceId: string; requestId: string } | null {
  if (!memo.startsWith(REGISTRY_MEMO_PREFIX)) return null;
  const rest = memo.slice(REGISTRY_MEMO_PREFIX.length);
  const [serviceId, requestId] = rest.split(":");
  if (!serviceId || !requestId) return null;
  return { serviceId, requestId };
}

export function createPaymentChallenge(
  service: AgentService,
  resourceUrl: string,
  requestId: string,
): X402Challenge {
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  return {
    status: 402,
    message: "Payment required for agent service access",
    accepts: [
      {
        scheme: "exact",
        network: "solana-devnet",
        asset: "SOL",
        amount: String(service.priceLamports),
        payTo: service.merchantWallet,
        resource: resourceUrl,
        memo: buildPaymentMemo(service.id, requestId),
        expiresAt,
      },
    ],
  };
}
