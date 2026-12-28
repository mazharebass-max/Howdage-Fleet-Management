"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
export default function BookingCompleteButton({bookingId}:{bookingId:string}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function complete(){if(!window.confirm("Confirm that this trip has been executed and mark the booking as completed?"))return;setBusy(true);setError("");try{const r=await fetch("/api/bookings/"+bookingId+"/complete",{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to complete booking.");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to complete booking.");}finally{setBusy(false);}}
 return <div className="invoiceActionWrap"><button type="button" className="secondaryBtn invoiceConvertBtn" disabled={busy} onClick={complete}>{busy?"Updating…":"Mark as completed"}</button>{error&&<span className="mutedCell">{error}</span>}</div>;
}
