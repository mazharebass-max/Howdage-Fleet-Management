"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
export default function LoginPage() {
  const [email,setEmail]=useState("Mazhar.ebass@gmail.com"); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const router=useRouter();
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign in failed");router.replace("/");router.refresh();}catch(err){setError(err instanceof Error?err.message:"Sign in failed");}finally{setBusy(false);}}
  return <main className="authWrap"><form className="authCard" onSubmit={submit}><div className="brand">Howdage</div><div className="small">FLEET & OPERATIONS MANAGEMENT</div><h1>Welcome back</h1><p className="sub">Sign in to your operations workspace.</p><label>Email address</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/>{error&&<p className="error">{error}</p>}<button disabled={busy}>{busy?"Signing in…":"Sign in"}</button><p className="authFoot">First-time setup? <Link href="/setup">Create the initial administrator</Link></p></form></main>;
}
