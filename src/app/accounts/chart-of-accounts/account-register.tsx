"use client";
import { useMemo, useState } from "react";

type AccountRow = { id: string; code: string; name: string; type: string; active: boolean };
const types = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"];

export default function AccountRegister({ accounts }: { accounts: AccountRow[] }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("ALL");
  const [status, setStatus] = useState("ACTIVE");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      const matchesQuery = !q || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
      const matchesType = type === "ALL" || a.type === type;
      const matchesStatus = status === "ALL" || (status === "ACTIVE" ? a.active : !a.active);
      return matchesQuery && matchesType && matchesStatus;
    });
  }, [accounts, query, type, status]);

  return <section className="panel accountingPanel">
    <div className="panelHead">
      <div><h2>General ledger accounts</h2><p>Search and filter accounts by code, name, classification and status.</p></div>
      <span className="statusPill confirmed">{filtered.length} / {accounts.length} SHOWN</span>
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 2fr) minmax(150px, 1fr) minmax(140px, 1fr)", gap: 12, margin: "4px 0 18px" }}>
      <label className="field">Search accounts<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by account code or name" /></label>
      <label className="field">Classification<select value={type} onChange={(e) => setType(e.target.value)}><option value="ALL">All classifications</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
      <label className="field">Account status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ACTIVE">Active accounts</option><option value="INACTIVE">Inactive accounts</option><option value="ALL">All statuses</option></select></label>
    </div>
    <div className="tableWrap"><table><thead><tr><th>CODE</th><th>ACCOUNT NAME</th><th>CLASSIFICATION</th><th>STATUS</th></tr></thead><tbody>
      {filtered.map((a) => <tr key={a.id}><td className="refCell">{a.code}</td><td>{a.name}</td><td>{a.type}</td><td><span className={"statusPill " + (a.active ? "confirmed" : "")}>{a.active ? "ACTIVE" : "INACTIVE"}</span></td></tr>)}
      {!filtered.length && <tr><td colSpan={4} style={{ textAlign: "center", padding: 28, color: "var(--muted, #64748b)" }}>No accounts match these filters.</td></tr>}
    </tbody></table></div>
  </section>;
}
