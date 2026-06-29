#!/usr/bin/env node
/**
 * Demo script: lists services and shows x402 payment flow preview.
 * Run with API server started: npm run dev:api
 */
import { AgentGridClient } from "@agentgrid/sdk";

const API_URL = process.env.AGENTGRID_API_URL ?? "http://localhost:8787";
const client = new AgentGridClient({ apiBaseUrl: API_URL });

async function main() {
  console.log("AgentGrid Demo\n");
  console.log(`API: ${API_URL}\n`);

  const services = await client.listServices();
  console.log(`Found ${services.length} services:\n`);

  for (const service of services) {
    console.log(`• ${service.name} (${service.id})`);
    console.log(`  Price: ${service.priceLamports} lamports`);
    console.log(`  Endpoint: ${service.endpoint}\n`);
  }

  const first = services[0];
  if (first) {
    const challenge = client.buildChallengePreview(first);
    console.log("Sample x402 challenge for first service:\n");
    console.log(JSON.stringify(challenge, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
