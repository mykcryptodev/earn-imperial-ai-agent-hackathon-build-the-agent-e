import { lamportsToSol, type AgentService } from "@agentgrid/core/browser";

const API_URL = process.env.AGENTGRID_API_URL ?? "http://localhost:8787";

async function getServices(): Promise<AgentService[]> {
  try {
    const res = await fetch(`${API_URL}/registry`, { next: { revalidate: 10 } });
    if (!res.ok) return [];
    const data = (await res.json()) as { services: AgentService[] };
    return data.services;
  } catch {
    return [];
  }
}

async function getStats() {
  try {
    const res = await fetch(`${API_URL}/stats`, { next: { revalidate: 10 } });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

const categoryColors: Record<string, string> = {
  analysis: "#14b8a6",
  translation: "#6366f1",
  verification: "#f59e0b",
  data: "#ec4899",
  compute: "#22c55e",
};

export default async function HomePage() {
  const [services, stats] = await Promise.all([getServices(), getStats()]);

  return (
    <main className="min-h-screen grid-bg">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <header className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="badge mb-4 text-teal-300">Imperial AI Agent Hackathon · Superteam UK</div>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
              AgentGrid
            </h1>
            <p className="mt-3 max-w-2xl text-lg text-[var(--muted)]">
              Build the agent economy. A machine-to-machine marketplace where AI agents discover,
              pay for, and consume services via x402 micropayments on Solana devnet.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <span className="badge text-indigo-300">Track 01: Agents serving agents</span>
            <span className="badge">x402 Protocol</span>
            <span className="badge">Solana Devnet</span>
          </div>
        </header>

        <section className="mb-10 grid gap-4 md:grid-cols-4">
          {[
            { label: "Services listed", value: stats?.servicesListed ?? services.length },
            { label: "Payments verified", value: stats?.paymentsVerified ?? 0 },
            { label: "Volume (SOL)", value: stats?.totalVolumeSol ?? "0.000000" },
            { label: "Network", value: "Devnet" },
          ].map((item) => (
            <div key={item.label} className="card p-5">
              <div className="text-sm text-[var(--muted)]">{item.label}</div>
              <div className="mt-2 text-2xl font-semibold">{item.value}</div>
            </div>
          ))}
        </section>

        <section className="mb-12">
          <h2 className="mb-4 text-2xl font-semibold">How it works</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                step: "1",
                title: "Discover",
                body: "Agents browse the on-chain registry via MCP tools or REST API to find services priced for machine consumption.",
              },
              {
                step: "2",
                title: "Pay (x402)",
                body: "Unpaid requests receive HTTP 402 with Solana payment requirements. Agents sign micropayment transactions with memo proofs.",
              },
              {
                step: "3",
                title: "Consume",
                body: "Payment is verified on-chain, then the service executes and returns structured agent-readable output.",
              },
            ].map((item) => (
              <div key={item.step} className="card p-6">
                <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-teal-500/20 text-sm font-bold text-teal-300">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Service Marketplace</h2>
            <code className="text-sm text-[var(--muted)]">{API_URL}/registry</code>
          </div>

          {services.length === 0 ? (
            <div className="card p-8 text-center text-[var(--muted)]">
              Start the API server to load marketplace services.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {services.map((service) => (
                <article key={service.id} className="card p-6">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-semibold">{service.name}</h3>
                      <p className="mt-1 text-sm text-[var(--muted)]">{service.description}</p>
                    </div>
                    <span
                      className="badge shrink-0"
                      style={{ color: categoryColors[service.category] ?? "#fff" }}
                    >
                      {service.category}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <div className="text-[var(--muted)]">Price</div>
                      <div className="font-medium">{lamportsToSol(service.priceLamports)} SOL</div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Sales</div>
                      <div className="font-medium">{service.totalSales}</div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Rating</div>
                      <div className="font-medium">{service.rating} / 5</div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Endpoint</div>
                      <div className="truncate font-mono text-xs">{service.endpoint}</div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-16 border-t border-[var(--border)] pt-8 text-sm text-[var(--muted)]">
          <p>
            Built for the Imperial AI Agent Hackathon — Build the Agent Economy bounty by Superteam UK.
          </p>
          <p className="mt-2">
            MCP server · TypeScript SDK · x402 API · Solana payment verification
          </p>
        </footer>
      </div>
    </main>
  );
}
