"use client";
import { useState } from "react";
import Link from "next/link";

export default function SampleDataLoader() {
  const [loading,setLoading] = useState(false);
  const [result,setResult] = useState<{vehicles:number;trips:number;customers?:number;drivers?:number;alreadyLoaded?:boolean}|null>(null);
  const [error,setError] = useState("");
  async function load() {
    setLoading(true); setError(""); setResult(null);
    try {
      const response = await fetch("/api/sample-data",{method:"POST"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load sample data.");
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load sample data."); }
    finally { setLoading(false); }
  }
  return <div style={{marginTop:24}}>
    <button className="primaryBtn" type="button" onClick={load} disabled={loading}>{loading ? "Creating sample records…" : "＋ Create 20 vehicles and 30 trips"}</button>
    {error ? <p role="alert" style={{color:"#b91c1c",marginTop:14}}>{error}</p> : null}
    {result ? <div style={{marginTop:16,padding:16,border:"1px solid #bbf7d0",borderRadius:10,background:"#f0fdf4",color:"#166534"}}>
      <b>{result.alreadyLoaded ? "Sample dataset already exists" : "Sample dataset created successfully"}</b>
      <p style={{margin:"6px 0"}}>{result.vehicles} vehicles · {result.trips} trips{result.customers ? ` · ${result.customers} customers · ${result.drivers} drivers` : ""}</p>
      <Link href="/reports?view=dayplan" style={{fontWeight:600,textDecoration:"underline"}}>Open Fleet day plan</Link>
      {" · "}<Link href="/bookings" style={{fontWeight:600,textDecoration:"underline"}}>View trips</Link>
    </div> : null}
    <p style={{fontSize:13,color:"#64748b",marginTop:12}}>This is demo data. The loader is administrator-only and prevents duplicate sample trips.</p>
  </div>;
}
