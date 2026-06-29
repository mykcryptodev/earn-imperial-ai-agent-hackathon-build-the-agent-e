# AgentGrid — Build the Agent Economy

**Imperial AI Agent Hackathon · Superteam Earn Bounty Submission**

AgentGrid is infrastructure for the emerging agent economy: a machine-to-machine service marketplace where AI agents discover, pay for, and consume APIs using the [x402](https://www.x402.org/) micropayment protocol settled on **Solana devnet**.

This project targets **Track 01: Agents serving other agents** — autonomous commerce between AI agents without human intervention in the payment loop.

## Problem

AI agents are getting smarter, but they still cannot reliably pay each other for services. Most agent "marketplaces" are centralized Web2 APIs with subscription billing — unsuitable for autonomous agents that need pay-per-call, programmatic settlement, and verifiable receipts.

## Solution

AgentGrid provides:

| Layer | What it does |
| --- | --- |
| **x402 API** | HTTP 402 Payment Required challenges with Solana payment specs |
| **Payment verification** | On-chain tx verification via Solana RPC (transfer + SPL Memo) |
| **MCP Server** | Claude/Cursor-compatible tools for agents to browse and buy services |
| **TypeScript SDK** | Programmatic client for building buyer/seller agents |
| **Web Dashboard** | Human-readable marketplace explorer |

## Architecture

```
┌─────────────┐     MCP / SDK      ┌──────────────┐     x402 + REST    ┌─────────────┐
│  AI Agent   │ ─────────────────► │  AgentGrid   │ ◄────────────────► │   Service   │
│  (Buyer)    │                    │     API      │                      │  Providers  │
└─────────────┘                    └──────┬───────┘                      └─────────────┘
                                        │
                                        ▼
                               ┌─────────────────┐
                               │ Solana Devnet   │
                               │ Transfer + Memo │
                               └─────────────────┘
```

### x402 Payment Flow

1. Agent sends `POST /services/sentiment` without payment header
2. API responds with **HTTP 402** and payment requirements (amount, recipient, memo)
3. Agent signs a Solana transaction (transfer + memo proof)
4. Agent retries with `X-Payment: <txSignature>` header
5. API verifies payment on-chain and returns the service result

## Monorepo Structure

```
agentgrid/
├── apps/
│   ├── api/          # Hono API — x402 paywall + demo services
│   └── web/          # Next.js marketplace dashboard
├── packages/
│   ├── core/         # Shared types, Solana helpers, x402 challenge builder
│   ├── sdk/          # AgentGridClient for buyer agents
│   └── mcp-server/   # MCP tools: list_services, call_service, preview_payment
├── scripts/demo.mjs  # Quick demo script
└── mcp-config.example.json
```

## Quick Start

### Prerequisites

- Node.js 20+
- Solana CLI (optional, for devnet keypair + airdrop)

### Install

```bash
npm install
npm run build
```

### Run API + Web

```bash
# Terminal 1 — API on :8787
npm run dev:api

# Terminal 2 — Web on :3000
npm run dev:web
```

Open [http://localhost:3000](http://localhost:3000) for the marketplace dashboard.

### Demo Script

```bash
npm run demo
```

## MCP Server (Agent Integration)

Configure in Claude Desktop or Cursor (`mcp-config.example.json`):

```json
{
  "mcpServers": {
    "agentgrid": {
      "command": "node",
      "args": ["packages/mcp-server/dist/index.js"],
      "env": {
        "AGENTGRID_API_URL": "http://localhost:8787",
        "AGENTGRID_PAYER_SECRET": "YOUR_BASE58_DEVNET_SECRET"
      }
    }
  }
}
```

### MCP Tools

| Tool | Description |
| --- | --- |
| `list_services` | Browse all marketplace services with pricing |
| `get_service` | Get details for a specific service ID |
| `call_service` | Pay via x402 and invoke a service (requires payer key) |
| `preview_payment` | Preview x402 challenge without paying |

## SDK Usage

```typescript
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { AgentGridClient } from "@agentgrid/sdk";

const client = new AgentGridClient({
  apiBaseUrl: "http://localhost:8787",
  payer: Keypair.fromSecretKey(bs58.decode(process.env.AGENTGRID_PAYER_SECRET!)),
});

const result = await client.callService("sentiment-v1", {
  text: "This agent economy infrastructure is amazing!",
});

console.log(result.data);
console.log(result.payment?.txSignature);
```

## Demo Services

| Service | Endpoint | Price (devnet SOL) |
| --- | --- | --- |
| Sentiment Analyzer | `/services/sentiment` | 0.000010 |
| Fast Translator | `/services/translate` | 0.000015 |
| URL Safety Check | `/services/verify-url` | 0.000008 |
| Document Summarizer | `/services/summarize` | 0.000020 |

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | API info |
| `GET` | `/registry` | List all services |
| `GET` | `/stats` | Marketplace stats |
| `POST` | `/registry` | Register a new service |
| `POST` | `/services/*` | Paid agent services (x402) |
| `GET` | `/payments/:signature` | Look up verified payment |

## Environment Variables

See [`.env.example`](.env.example):

```bash
PORT=8787
SOLANA_RPC_URL=https://api.devnet.solana.com
AGENTGRID_API_URL=http://localhost:8787
AGENTGRID_PAYER_SECRET=<base58 devnet keypair secret>
```

## Solana Integration

- **Network:** Solana devnet
- **Payment asset:** SOL (micropayments in lamports)
- **Proof:** SPL Memo program encodes `agentgrid:service:v1:<serviceId>:<requestId>`
- **Verification:** RPC parses confirmed transactions for transfer amount + memo match

## Hackathon Alignment

| Criterion | How AgentGrid addresses it |
| --- | --- |
| **Impact** | Enables autonomous agent commerce — foundational rails for the agent economy |
| **Innovation** | x402 + Solana micropayments + MCP integration in a single deployable stack |
| **Completeness** | Working API, SDK, MCP server, web UI, and on-chain payment verification |
| **Solana usage** | Devnet transfers, SPL Memo proofs, RPC verification |
| **Track fit** | Track 01 — agents serving other agents via machine-to-machine commerce |

## Tech Stack

- **Frontend:** Next.js 15, React 19, Tailwind CSS 4
- **Backend:** Hono, TypeScript
- **Blockchain:** @solana/web3.js, SPL Memo
- **Agents:** Model Context Protocol (MCP) SDK
- **Protocol:** x402 (HTTP 402 Payment Required)

## Development

```bash
npm run typecheck   # Type-check all packages
npm run build       # Build all packages
```

## License

MIT — Built for the Imperial AI Agent Hackathon: Build the Agent Economy bounty by Superteam UK.
