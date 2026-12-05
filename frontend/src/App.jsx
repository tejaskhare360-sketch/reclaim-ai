import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const NAV_ITEMS = [
  { name: "Overview", icon: "◫" },
  { name: "Transactions", icon: "⇄" },
  { name: "My Claims", icon: "▤" },
  { name: "Complaints", icon: "✉" },
  { name: "Reclaim Agent", icon: "✳" },
];

function formatAmount(value) {
  if (value === null || value === undefined) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function StatCard({ label, value, note }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#111613] p-5">
      <p className="text-sm text-gray-400">{label}</p>
      <h3 className="mt-3 text-2xl font-semibold text-white">{value}</h3>
      {note && <p className="mt-2 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 bg-[#111613] px-6 py-14 text-center">
      <div className="text-3xl text-emerald-400">◇</div>
      <h3 className="mt-4 text-lg font-medium text-white">{title}</h3>
      <p className="mt-2 text-sm text-gray-400">{description}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const value = String(status || "UNKNOWN").toUpperCase();

  let styles = "bg-gray-500/10 text-gray-400";

  if (["FAILED", "REJECTED"].includes(value)) {
    styles = "bg-red-500/10 text-red-400";
  } else if (["PASSED", "GENERATED", "RESOLVED"].includes(value)) {
    styles = "bg-emerald-500/10 text-emerald-400";
  } else if (["PENDING", "UNRESOLVED"].includes(value)) {
    styles = "bg-yellow-500/10 text-yellow-400";
  }

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium ${styles}`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}

function TransactionTable({ transactions, showClaims = false }) {
  if (!transactions.length) {
    return (
      <EmptyState
        title="No transactions found"
        description="Upload your transaction CSV from the Overview page to get started."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#151c17] text-xs uppercase text-gray-400">
          <tr>
            <th className="px-5 py-4">Reference</th>
            <th className="px-5 py-4">Description</th>
            <th className="px-5 py-4">Amount</th>
            {!showClaims && <th className="px-5 py-4">Status</th>}
            <th className="px-5 py-4">Rule match</th>
            <th className="px-5 py-4">Est. compensation</th>
            <th className="px-5 py-4">Guardian</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-white/5">
          {transactions.map((transaction, index) => {
            const analysis = transaction.rbi_analysis || {};
            const compensation = analysis.compensation || {};
            const guardian = analysis.guardian_review || {};

            return (
              <tr
                key={transaction.reference || index}
                className="text-gray-300 transition hover:bg-white/[0.02]"
              >
                <td className="px-5 py-4 font-medium text-white">
                  {transaction.reference || "—"}
                </td>

                <td className="px-5 py-4">
                  {transaction.description || "UPI transaction"}
                </td>

                <td className="px-5 py-4">
                  {formatAmount(transaction.amount)}
                </td>

                {!showClaims && (
                  <td className="px-5 py-4">
                    <StatusBadge status={transaction.status} />
                  </td>
                )}

                <td className="px-5 py-4">
                  {analysis.eligible_for_review ? (
                    <span className="text-emerald-400">Potential match</span>
                  ) : (
                    <span className="text-gray-500">No match</span>
                  )}
                </td>

                <td className="px-5 py-4">
                  {compensation.estimated_compensation !== undefined &&
                  compensation.estimated_compensation !== null
                    ? formatAmount(compensation.estimated_compensation)
                    : "—"}
                </td>

                <td className="px-5 py-4">
                  <StatusBadge status={guardian.guardian_status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ComplaintCard({ transaction }) {
  const draft = transaction.rbi_analysis?.complaint_draft || {};

  return (
    <div className="rounded-xl border border-white/10 bg-[#111613] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-medium text-white">
            Complaint for {transaction.reference || "Transaction"}
          </h3>
          <p className="mt-1 text-sm text-gray-400">
            {transaction.description || "UPI transaction"}
          </p>
        </div>

        <StatusBadge status={draft.draft_status} />
      </div>

      <div className="mt-5 whitespace-pre-wrap rounded-lg bg-black/20 p-4 text-sm leading-7 text-gray-300">
        {draft.complaint ||
          draft.draft ||
          draft.complaint_text ||
          "Complaint draft generated. Draft content is not available in this response."}
      </div>

      <p className="mt-4 text-xs text-yellow-400">
        Human review required. This complaint has not been submitted.
      </p>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState("Overview");

  const [file, setFile] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [agentGoal, setAgentGoal] = useState("");
  const [agentResponse, setAgentResponse] = useState("");
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState("");

  const transactions = data?.transactions || [];

  const potentialMatches = transactions.filter(
    (transaction) => transaction.rbi_analysis?.eligible_for_review
  );

  const generatedComplaints = transactions.filter(
    (transaction) =>
      transaction.rbi_analysis?.complaint_draft?.draft_status === "GENERATED"
  );

  const estimatedCompensation = potentialMatches.reduce(
    (total, transaction) =>
      total +
      (transaction.rbi_analysis?.compensation?.estimated_compensation || 0),
    0
  );

  const guardianPassed = potentialMatches.filter(
    (transaction) =>
      transaction.rbi_analysis?.guardian_review?.guardian_status === "PASSED"
  ).length;

  async function uploadFile() {
    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/api/transactions/upload`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Upload failed.");
      }

      setData(result);
      setFile(null);
      setActive("Overview");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function runAgent() {
    if (!agentGoal.trim()) {
      setAgentError("Please enter instructions for the agent.");
      return;
    }

    if (!transactions.length) {
      setAgentError("Upload transaction data before running the agent.");
      return;
    }

    setAgentLoading(true);
    setAgentError("");
    setAgentResponse("");

    try {
      const response = await fetch(`${API_URL}/api/agent/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          goal: agentGoal,
          transactions,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Agent execution failed.");
      }

      setAgentResponse(
        result.response || result.message || JSON.stringify(result, null, 2)
      );
    } catch (err) {
      setAgentError(err.message || "Agent execution failed.");
    } finally {
      setAgentLoading(false);
    }
  }

  function selectPreset(goal) {
    setAgentGoal(goal);
    setAgentError("");
    setAgentResponse("");
  }

  return (
    <div className="min-h-screen bg-[#090d0a] text-white">
      <div className="flex min-h-screen">
        {/* SIDEBAR */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#090b0a] px-5 py-7">
          <div className="mb-12">
            <h1 className="text-2xl font-bold tracking-tight">
              reclaim<span className="text-emerald-400">.</span>
            </h1>
            <p className="mt-1 text-xs tracking-widest text-gray-500">
              FINANCIAL RIGHTS ASSISTANT
            </p>
          </div>

          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-gray-600">
            Workspace
          </p>

          <nav className="space-y-2">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.name}
                onClick={() => setActive(item.name)}
                className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition ${
                  active === item.name
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.name}
              </button>
            ))}
          </nav>

          <div className="mt-auto border-t border-white/10 pt-6">
            <p className="text-sm font-medium text-white">Guest User</p>
            <p className="mt-1 text-xs text-gray-500">Personal workspace</p>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1 px-8 py-8">
          <header className="mb-9 border-b border-white/10 pb-7">
            <p className="text-xs text-gray-500">
              Workspace / {active}
            </p>

            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              {active}
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              {active === "Overview" &&
                "Your financial rights, organised in one place."}
              {active === "Transactions" &&
                "Review and inspect your uploaded transaction records."}
              {active === "My Claims" &&
                "Explore potential RBI rule matches and preliminary estimates."}
              {active === "Complaints" &&
                "Review complaint drafts prepared for your approval."}
              {active === "Reclaim Agent" &&
                "An AI assistant to investigate your transaction records."}
            </p>
          </header>

          {/* OVERVIEW */}
          {active === "Overview" && (
            <div className="space-y-8">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Transactions analysed"
                  value={data ? data.total_transactions ?? transactions.length : "—"}
                  note="Records processed"
                />

                <StatCard
                  label="Flagged transactions"
                  value={data ? data.flagged_transactions ?? potentialMatches.length : "—"}
                  note="Requiring attention"
                />

                <StatCard
                  label="Potential rule matches"
                  value={data ? potentialMatches.length : "—"}
                  note="Preliminary evidence checks"
                />

                <StatCard
                  label="Estimated compensation"
                  value={data ? formatAmount(estimatedCompensation) : "—"}
                  note="Unverified preliminary estimate"
                />
              </section>

              <section className="rounded-xl border border-white/10 bg-[#111613] p-6">
                <div>
                  <h3 className="text-lg font-semibold">Upload transactions</h3>
                  <p className="mt-1 text-sm text-gray-400">
                    Upload a CSV file to analyse your UPI transaction records.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(event) => setFile(event.target.files?.[0] || null)}
                    className="block w-full max-w-sm text-sm text-gray-400 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-500/10 file:px-4 file:py-2 file:text-emerald-400 hover:file:bg-emerald-500/20"
                  />

                  <button
                    onClick={uploadFile}
                    disabled={loading}
                    className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {loading ? "Analysing..." : "Upload & Analyse"}
                  </button>
                </div>

                {file && (
                  <p className="mt-3 text-xs text-gray-400">
                    Selected: {file.name}
                  </p>
                )}

                {error && (
                  <p className="mt-4 text-sm text-red-400">{error}</p>
                )}
              </section>

              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Recent transactions</h3>
                  <button
                    onClick={() => setActive("Transactions")}
                    className="text-sm text-emerald-400 hover:text-emerald-300"
                  >
                    View all →
                  </button>
                </div>

                <TransactionTable transactions={transactions.slice(0, 5)} />
              </section>
            </div>
          )}

          {/* TRANSACTIONS */}
          {active === "Transactions" && (
            <section>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">All transactions</h3>
                  <p className="mt-1 text-sm text-gray-400">
                    {transactions.length} records in the current dataset.
                  </p>
                </div>
              </div>

              <TransactionTable transactions={transactions} />
            </section>
          )}

          {/* MY CLAIMS */}
          {active === "My Claims" && (
            <div className="space-y-8">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Potential claims"
                  value={data ? potentialMatches.length : "—"}
                  note="Preliminary rule matches"
                />

                <StatCard
                  label="Guardian passed"
                  value={data ? guardianPassed : "—"}
                  note="Internal consistency checks"
                />

                <StatCard
                  label="Awaiting review"
                  value={data ? potentialMatches.length - guardianPassed : "—"}
                  note="Human review may be required"
                />

                <StatCard
                  label="Estimated compensation"
                  value={data ? formatAmount(estimatedCompensation) : "—"}
                  note="Not a confirmed entitlement"
                />
              </section>

              <section>
                <h3 className="mb-2 text-lg font-semibold">
                  Potential claims
                </h3>
                <p className="mb-5 text-sm text-gray-400">
                  These records have preliminary evidence matching configured
                  RBI rules. This is not a legal eligibility decision.
                </p>

                <TransactionTable
                  transactions={potentialMatches}
                  showClaims
                />
              </section>
            </div>
          )}

          {/* COMPLAINTS */}
          {active === "Complaints" && (
            <section>
              <div className="mb-6">
                <h3 className="text-lg font-semibold">Generated complaints</h3>
                <p className="mt-1 text-sm text-gray-400">
                  Complaint drafts are prepared for human review. Nothing is
                  automatically submitted.
                </p>
              </div>

              {generatedComplaints.length ? (
                <div className="space-y-5">
                  {generatedComplaints.map((transaction, index) => (
                    <ComplaintCard
                      key={transaction.reference || index}
                      transaction={transaction}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No complaint drafts yet"
                  description="Complaint drafts will appear here when the system successfully generates them for a potential rule match."
                />
              )}
            </section>
          )}

          {/* RECLAIM AGENT */}
          {active === "Reclaim Agent" && (
            <section className="max-w-4xl space-y-6">
              <div className="rounded-xl border border-white/10 bg-[#111613] p-6">
                <div className="mb-5">
                  <h3 className="text-lg font-semibold">Talk to Reclaim Agent</h3>
                  <p className="mt-1 text-sm text-gray-400">
                    Give the agent a task involving your uploaded transactions.
                  </p>
                </div>

                <textarea
                  value={agentGoal}
                  onChange={(event) => setAgentGoal(event.target.value)}
                  placeholder="Example: Analyse all failed UPI transactions and explain potential RBI rule matches."
                  rows={5}
                  className="w-full resize-y rounded-lg border border-white/10 bg-[#090d0a] p-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-emerald-500"
                />

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      selectPreset(
                        "Inspect transaction UPI001 and explain its RBI rule match and compensation estimate."
                      )
                    }
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/5"
                  >
                    Inspect UPI001
                  </button>

                  <button
                    onClick={() =>
                      selectPreset(
                        "Analyse all uploaded transactions and identify potential RBI rule matches."
                      )
                    }
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/5"
                  >
                    Analyse all transactions
                  </button>

                  <button
                    onClick={() =>
                      selectPreset(
                        "Draft a complaint for the transaction that has a potential RBI rule match."
                      )
                    }
                    className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 hover:bg-white/5"
                  >
                    Draft a complaint
                  </button>
                </div>

                <button
                  onClick={runAgent}
                  disabled={agentLoading}
                  className="mt-6 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {agentLoading ? "Agent is working..." : "Run Reclaim Agent"}
                </button>

                {agentError && (
                  <p className="mt-4 text-sm text-red-400">{agentError}</p>
                )}
              </div>

              {agentResponse && (
                <div className="rounded-xl border border-emerald-500/20 bg-[#111613] p-6">
                  <h3 className="mb-4 font-semibold text-emerald-400">
                    Agent response
                  </h3>

                  <div className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
                    {agentResponse}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-white/10 bg-[#111613] p-5">
                <p className="text-xs leading-6 text-gray-500">
                  Reclaim Agent provides preliminary information based on
                  uploaded data and configured rules. It does not determine
                  legal eligibility, guarantee compensation, reverse
                  transactions, or submit complaints automatically. Verify
                  relevant details with your bank.
                </p>
              </div>
            </section>
          )}

          {/* FOOTER */}
          <footer className="mt-12 border-t border-white/10 pt-6">
            <p className="text-xs leading-6 text-gray-500">
              Reclaim AI provides preliminary analysis, not legal or financial
              advice. Transaction data and compensation estimates are
              unverified. Guardian checks internal consistency and is not an
              independent audit. Always verify details with your bank.
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}