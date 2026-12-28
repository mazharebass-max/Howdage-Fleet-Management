"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
type AccountOption = { id: string; code: string; name: string; type: string };
export default function JournalForm({ accounts, canPost }: { accounts: AccountOption[]; canPost: boolean }) {
  const router = useRouter();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    const formElement = event.currentTarget;
    const fd = new FormData(formElement);
    const lines = Array.from({length:6},(_,i)=>({
      accountId:String(fd.get("account"+i)||""),
      debit:Number(fd.get("debit"+i)||0),
      credit:Number(fd.get("credit"+i)||0)
    })).filter(x=>x.accountId && (x.debit>0 || x.credit>0));
    const day=String(fd.get("entryDate"));
    try {
      const res=await fetch("/api/accounts/journals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({entryDate:new Date(day+"T12:00:00.000Z").toISOString(),description:String(fd.get("description")||""),lines})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||"Journal could not be posted.");
      setSuccess("Journal "+data.reference+" posted successfully.");
      formElement.reset();
      router.refresh();
    } catch(e) { setError(e instanceof Error?e.message:"Unable to post journal."); }
    finally { setBusy(false); }
  }
  return <form className="journalForm" onSubmit={submit}>
    <div className="formGrid">
      <label className="field">Journal date<input name="entryDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
      <label className="field">Narration<input name="description" required minLength={3} maxLength={240} placeholder="e.g. Monthly office rent"/></label>
    </div>
    <div className="tableWrap journalLines"><table><thead><tr><th>ACCOUNT</th><th>DEBIT (SAR)</th><th>CREDIT (SAR)</th></tr></thead><tbody>
      {Array.from({length:6},(_,i)=><tr key={i}><td><select name={"account"+i} defaultValue=""><option value="">Select account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></td><td><input name={"debit"+i} type="number" min="0" step="0.01" placeholder="0.00"/></td><td><input name={"credit"+i} type="number" min="0" step="0.01" placeholder="0.00"/></td></tr>)}
    </tbody></table></div>
    {!canPost && <div className="formAlert errorAlert">Your role has view-only access to journal posting. Finance, Admin or Super Admin access is required.</div>}
    {error&&<div className="formAlert errorAlert">{error}</div>}{success&&<div className="formAlert successAlert">{success}</div>}
    <div className="formActions"><span>Debits must equal credits. Posted journals are recorded in the audit log.</span><button type="submit" disabled={busy||!canPost||accounts.length===0}>{busy?"Posting…":"Post journal"}</button></div>
  </form>;
}
