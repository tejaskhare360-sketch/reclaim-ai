import { useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const NAV_ITEMS = [
  { name: "Overview", icon: "▦" },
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

function StatusBadge({ status }) {
  const value = String(status || "UNKNOWN").toUpperCase();

  let type = "neutral";

  if (["FAILED", "REJECTED"].includes(value)) type = "danger";
  else if (["PASSED", "GENERATED", "RESOLVED"].includes(value))
    type = "success";
  else if (["PENDING", "UNRESOLVED"].includes(value)) type = "warning";

  return (
    <span className={`status-badge ${type}`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}

function StatCard({ label, value, note, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <h3>{value}</h3>
      <p>{note}</p>
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">◇</div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

function SectionHeading({ title, description, action }) {
  return (
    <div className="section-heading">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function TransactionTable({ transactions, showClaims = false }) {
  if (!transactions.length) {
    return (
      <EmptyState
        title="No transactions available"
        description="Upload your transaction CSV to view and analyse your records."
      />
    );
  }

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Reference ID</th>
            <th>Description</th>
            <th>Amount</th>
            {!showClaims && <th>Transaction status</th>}
            <th>Potential RBI match</th>
            <th>Estimated compensation</th>
            <th>Guardian review</th>
          </tr>
        </thead>

        <tbody>
          {transactions.map((transaction, index) => {
            const analysis = transaction.rbi_analysis || {};
            const compensation = analysis.compensation || {};
            const guardian = analysis.guardian_review || {};

            return (
              <tr key={transaction.reference || index}>
                <td className="reference-cell">
                  {transaction.reference || "—"}
                </td>

                <td>{transaction.description || "UPI transaction"}</td>

                <td>{formatAmount(transaction.amount)}</td>

                {!showClaims && (
                  <td>
                    <StatusBadge status={transaction.status} />
                  </td>
                )}

                <td>
                  {analysis.eligible_for_review ? (
                    <span className="match-text">Potential match</span>
                  ) : (
                    <span className="muted-text">No match</span>
                  )}
                </td>

                <td>
                  {compensation.estimated_compensation !== undefined &&
                  compensation.estimated_compensation !== null
                    ? formatAmount(compensation.estimated_compensation)
                    : "—"}
                </td>

                <td>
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
    <div className="complaint-card">
      <div className="complaint-card-header">
        <div>
          <h3>Complaint for {transaction.reference || "Transaction"}</h3>
          <p>{transaction.description || "UPI transaction"}</p>
        </div>
        <StatusBadge status={draft.draft_status} />
      </div>

      <div className="complaint-document">
        {draft.complaint ||
          draft.draft ||
          draft.complaint_text ||
          "Complaint draft generated. Draft content is not available in this response."}
      </div>

      <div className="notice-box warning-notice">
        Human review is required. This complaint has not been submitted.
      </div>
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

  const descriptions = {
    Overview: "Your financial rights and transaction information.",
    Transactions: "View and inspect your uploaded transaction records.",
    "My Claims": "Review potential RBI rule matches and preliminary estimates.",
    Complaints: "Review complaint drafts prepared for your approval.",
    "Reclaim Agent": "AI-assisted investigation of your transaction records.",
  };

  return (
    <div className="portal">

      {/* TOP GOVERNMENT-STYLE STRIP */}
      <div className="top-strip">
        <div className="container top-strip-inner">
          <span>भारत सरकार की आधिकारिक वेबसाइटों के लिए</span>
          <span>Independent Project · Reclaim AI</span>
        </div>
      </div>

      {/* MAIN HEADER */}
      <header className="portal-header">
        <div className="container header-inner">
          <div className="brand">
            <div className="brand-emblem">R</div>
            <div>
              <h1>RECLAIM AI</h1>
              <p>FINANCIAL RIGHTS ASSISTANCE PORTAL</p>
            </div>
          </div>

          <div className="header-right">
            <span className="portal-label">CONSUMER ASSISTANCE</span>
            <span className="header-divider"></span>
            <span className="language-label">English | हिन्दी</span>
          </div>
        </div>
      </header>

      {/* TRICOLOR ACCENT */}
      <div className="tricolor-bar">
        <span></span>
        <span></span>
        <span></span>
      </div>

      {/* NAVIGATION */}
      <nav className="portal-nav">
        <div className="container nav-inner">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.name}
              onClick={() => setActive(item.name)}
              className={`nav-item ${active === item.name ? "active" : ""}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </div>
      </nav>

      {/* PAGE CONTENT */}
      <main className="container main-content">

        {/* BREADCRUMB */}
        <div className="breadcrumb">
          <span>Home</span>
          <span>›</span>
          <strong>{active}</strong>
        </div>

        {/* PAGE TITLE */}
        <div className="page-heading">
          <div>
            <div className="eyebrow">RECLAIM AI · CONSUMER SUPPORT</div>
            <h2>{active}</h2>
            <p>{descriptions[active]}</p>
          </div>

          <div className="portal-status">
            <span className="online-dot"></span>
            System available
          </div>
        </div>

        {/* OVERVIEW */}
        {active === "Overview" && (
          <div className="page-sections">

            <div className="notice-box info-notice">
              <strong>Welcome to Reclaim AI</strong>
              <p>
                An independent consumer assistance platform designed to help
                users understand potential RBI rules relating to failed UPI
                transactions.
              </p>
            </div>

            <section className="stats-grid">
              <StatCard
                label="Transactions analysed"
                value={data ? data.total_transactions ?? transactions.length : "—"}
                note="Records processed"
                icon="▤"
              />

              <StatCard
                label="Flagged transactions"
                value={data ? data.flagged_transactions ?? potentialMatches.length : "—"}
                note="Records requiring attention"
                icon="⚑"
              />

              <StatCard
                label="Potential rule matches"
                value={data ? potentialMatches.length : "—"}
                note="Preliminary evidence checks"
                icon="✓"
              />

              <StatCard
                label="Estimated compensation"
                value={data ? formatAmount(estimatedCompensation) : "—"}
                note="Unverified preliminary estimate"
                icon="₹"
              />
            </section>

            <section className="panel">
              <SectionHeading
                title="Upload transaction records"
                description="Submit a CSV file containing your UPI transaction records for preliminary analysis."
              />

              <div className="upload-area">
                <div className="upload-icon">⇧</div>
                <div className="upload-content">
                  <h4>Select transaction file</h4>
                  <p>Supported format: CSV</p>

                  <input
                    type="file"
                    accept=".csv"
                    onChange={(event) =>
                      setFile(event.target.files?.[0] || null)
                    }
                  />

                  {file && (
                    <p className="selected-file">
                      Selected file: {file.name}
                    </p>
                  )}
                </div>

                <button
                  onClick={uploadFile}
                  disabled={loading}
                  className="primary-button"
                >
                  {loading ? "Analysing..." : "Upload & Analyse"}
                </button>
              </div>

              {error && <div className="error-message">{error}</div>}

              <div className="form-note">
                Please ensure that uploaded records do not contain UPI PINs,
                OTPs, passwords or other authentication credentials.
              </div>
            </section>

            <section className="panel">
              <SectionHeading
                title="Recent transactions"
                description="A summary of your recently analysed records."
                action={
                  <button
                    className="text-button"
                    onClick={() => setActive("Transactions")}
                  >
                    View all →
                  </button>
                }
              />

              <TransactionTable transactions={transactions.slice(0, 5)} />
            </section>
          </div>
        )}

        {/* TRANSACTIONS */}
        {active === "Transactions" && (
          <section className="panel">
            <SectionHeading
              title="Transaction records"
              description={`${transactions.length} records in the current dataset.`}
            />

            <TransactionTable transactions={transactions} />
          </section>
        )}

        {/* MY CLAIMS */}
        {active === "My Claims" && (
          <div className="page-sections">
            <section className="stats-grid">
              <StatCard
                label="Potential claims"
                value={data ? potentialMatches.length : "—"}
                note="Preliminary rule matches"
                icon="▤"
              />

              <StatCard
                label="Guardian passed"
                value={data ? guardianPassed : "—"}
                note="Internal consistency checks"
                icon="✓"
              />

              <StatCard
                label="Awaiting review"
                value={data ? potentialMatches.length - guardianPassed : "—"}
                note="Human review may be required"
                icon="⌛"
              />

              <StatCard
                label="Estimated compensation"
                value={data ? formatAmount(estimatedCompensation) : "—"}
                note="Not a confirmed entitlement"
                icon="₹"
              />
            </section>

            <section className="panel">
              <SectionHeading
                title="Potential claims"
                description="Preliminary evidence matching configured RBI rules."
              />

              <div className="notice-box warning-notice">
                A potential rule match is not a legal determination of
                eligibility or confirmed entitlement to compensation.
              </div>

              <TransactionTable
                transactions={potentialMatches}
                showClaims
              />
            </section>
          </div>
        )}

        {/* COMPLAINTS */}
        {active === "Complaints" && (
          <section className="panel">
            <SectionHeading
              title="Generated complaint drafts"
              description="Review the complaint drafts prepared for your approval."
            />

            {generatedComplaints.length ? (
              <div className="complaint-list">
                {generatedComplaints.map((transaction, index) => (
                  <ComplaintCard
                    key={transaction.reference || index}
                    transaction={transaction}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No complaint drafts available"
                description="Complaint drafts will appear here when generated for a potential rule match."
              />
            )}
          </section>
        )}

        {/* RECLAIM AGENT */}
        {active === "Reclaim Agent" && (
          <div className="agent-layout">
            <section className="panel">
              <SectionHeading
                title="Reclaim AI Assistant"
                description="Provide an instruction to analyse your uploaded transaction records."
              />

              <label className="field-label">Your instruction</label>

              <textarea
                value={agentGoal}
                onChange={(event) => setAgentGoal(event.target.value)}
                placeholder="Example: Analyse all failed UPI transactions and explain potential RBI rule matches."
                rows={5}
                className="agent-textarea"
              />

              <div className="preset-area">
                <p>Suggested instructions</p>

                <div className="preset-buttons">
                  <button
                    onClick={() =>
                      selectPreset(
                        "Inspect transaction UPI001 and explain its RBI rule match and compensation estimate."
                      )
                    }
                  >
                    Inspect UPI001
                  </button>

                  <button
                    onClick={() =>
                      selectPreset(
                        "Analyse all uploaded transactions and identify potential RBI rule matches."
                      )
                    }
                  >
                    Analyse all transactions
                  </button>

                  <button
                    onClick={() =>
                      selectPreset(
                        "Draft a complaint for the transaction that has a potential RBI rule match."
                      )
                    }
                  >
                    Draft a complaint
                  </button>
                </div>
              </div>

              <button
                onClick={runAgent}
                disabled={agentLoading}
                className="primary-button agent-button"
              >
                {agentLoading ? "Processing request..." : "Run Reclaim Agent"}
              </button>

              {agentError && (
                <div className="error-message">{agentError}</div>
              )}
            </section>

            {agentResponse && (
              <section className="panel">
                <SectionHeading title="Assistant response" />
                <div className="agent-response">{agentResponse}</div>
              </section>
            )}

            <div className="notice-box info-notice">
              Reclaim AI provides preliminary information based on uploaded
              records and configured rules. It does not determine legal
              eligibility, guarantee compensation, reverse transactions or
              submit complaints automatically.
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="portal-footer">
        <div className="tricolor-bar">
          <span></span>
          <span></span>
          <span></span>
        </div>

        <div className="container footer-content">
          <div>
            <h3>RECLAIM AI</h3>
            <p>Independent Financial Rights Assistance Platform</p>
          </div>

          <div className="footer-disclaimer">
            Reclaim AI is not affiliated with or endorsed by the Government
            of India, RBI, NPCI or any bank. It provides preliminary
            information, not legal or financial advice. Verify all details
            with your bank.
          </div>
        </div>

        <div className="footer-bottom">
          © 2026 Reclaim AI · Independent Project
        </div>
      </footer>
    </div>
  );
}