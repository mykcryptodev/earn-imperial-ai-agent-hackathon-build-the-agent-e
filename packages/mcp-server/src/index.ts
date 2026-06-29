#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { z } from "zod";
import { AgentGridClient } from "@agentgrid/sdk";
import { lamportsToSol, type AgentService } from "@agentgrid/core";

const API_BASE_URL = process.env.AGENTGRID_API_URL ?? "http://localhost:8787";
const PAYER_SECRET = process.env.AGENTGRID_PAYER_SECRET;

const payer = PAYER_SECRET
  ? Keypair.fromSecretKey(bs58.decode(PAYER_SECRET))
  : undefined;

const client = new AgentGridClient({
  apiBaseUrl: API_BASE_URL,
  payer,
});

const server = new McpServer({
  name: "agentgrid",
  version: "1.0.0",
});

server.tool(
  "list_services",
  "Browse the AgentGrid marketplace of agent-consumable services with x402 pricing",
  {},
  async () => {
    const services = await client.listServices();
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            services.map((s: AgentService) => ({
              id: s.id,
              name: s.name,
              description: s.description,
              category: s.category,
              priceSol: lamportsToSol(s.priceLamports),
              priceLamports: s.priceLamports,
              rating: s.rating,
              totalSales: s.totalSales,
            })),
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  "get_service",
  "Get details for a specific AgentGrid service by ID",
  { serviceId: z.string().describe("Service ID from the marketplace registry") },
  async ({ serviceId }) => {
    const service = await client.getService(serviceId);
    if (!service) {
      return {
        content: [{ type: "text", text: `Service not found: ${serviceId}` }],
        isError: true,
      };
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ...service,
              priceSol: lamportsToSol(service.priceLamports),
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  "call_service",
  "Purchase and invoke an agent service using x402 micropayments on Solana devnet",
  {
    serviceId: z.string().describe("Service ID to purchase"),
    payload: z.record(z.unknown()).describe("JSON payload for the service endpoint"),
  },
  async ({ serviceId, payload }) => {
    if (!payer) {
      return {
        content: [
          {
            type: "text",
            text: "AGENTGRID_PAYER_SECRET env var required for paid service calls. Set a base58-encoded Solana devnet keypair secret.",
          },
        ],
        isError: true,
      };
    }

    try {
      const result = await client.callService(serviceId, payload);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                service: result.service.name,
                data: result.data,
                payment: result.payment,
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: error instanceof Error ? error.message : String(error),
          },
        ],
        isError: true,
      };
    }
  },
);

server.tool(
  "preview_payment",
  "Preview the x402 payment challenge for a service without paying",
  { serviceId: z.string().describe("Service ID to preview pricing for") },
  async ({ serviceId }) => {
    const service = await client.getService(serviceId);
    if (!service) {
      return {
        content: [{ type: "text", text: `Service not found: ${serviceId}` }],
        isError: true,
      };
    }

    const challenge = client.buildChallengePreview(service);
    return {
      content: [{ type: "text", text: JSON.stringify(challenge, null, 2) }],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("AgentGrid MCP server running on stdio");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
