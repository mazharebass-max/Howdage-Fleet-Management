"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
type Option={id:string;name:string};
type VehicleOption={id:string;registration:string;type:string;capacity:number};
type Suggestion={id:string;score:number;reason:string;name?:string;registration?:string;type?:string;capacity?:number};
export default function BookingForm({customers,vehicles,drivers}:{customers:Option[];vehicles:VehicleOption[];drivers:Option[]}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [success,setSuccess]=useState("");
 const [driverId,setDriverId]=useState("");const [vehicleId,setVehicleId]=useState("");const [origin,setOrigin]=useState("");const [destination,setDestination]=useState("");const [pickupAt,setPickupAt]=useState("");const [returnAt,setReturnAt]=useState("");const [passengers,setPassengers]=useState("1");
 const [driverSuggestions,setDriverSuggestions]=useState<Suggestion[]>([]);const [vehicleSuggestions,setVehicleSuggestions]=useState<Suggestion[]>([]);const [suggestionMessage,setSuggestionMessage]=useState("Enter route, pickup time and passengers to see recommended resources.");const [suggesting,setSuggesting]=useState(false);
 function calculateCommission(from:string,to:string){const normalize=(v:string)=>v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();const classify=(v:string)=>{const p=normalize(v);if(/\b(makkah|mecca|mka)\b/.test(p))return "makkah";if(/\b(jeddah|jed|kaia)\b/.test(p)||p.includes("jeddah airport")||p.includes("king abdulaziz international airport"))return "jeddah";if(/\b(madinah|madina|medina)\b/.test(p))return "madinah";return "";};const a=classify(from),b=classify(to);if(!a||!b||a===b)return "";if((a==="makkah"&&b==="jeddah")||(a==="jeddah"&&b==="makkah"))return "30.00";if((a==="madinah"&&(b==="makkah"||b==="jeddah"))||(b==="madinah"&&(a==="makkah"||a==="jeddah")))return "70.00";return "";}
 const driverCommissionAmount=calculateCommission(origin,destination);
 useEffect(()=>{if(origin.trim().length<2||destination.trim().length<2||!pickupAt||Number(passengers)<1){setDriverSuggestions([]);setVehicleSuggestions([]);return;}
  const timer=setTimeout(async()=>{setSuggesting(true);try{const response=await fetch("/api/bookings/suggestions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({origin,destination,pickupAt:new Date(pickupAt).toISOString(),returnAt:returnAt?new Date(returnAt).toISOString():undefined,passengers:Number(passengers)})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Suggestions unavailable");setDriverSuggestions(result.drivers||[]);setVehicleSuggestions(result.vehicles||[]);if(!driverId&&result.drivers?.[0])setDriverId(result.drivers[0].id);if(!vehicleId&&result.vehicles?.[0])setVehicleId(result.vehicles[0].id);setSuggestionMessage(result.drivers?.length&&result.vehicles?.length?"Recommended assignments are preselected. Review the reasons and change them if needed.":"No fully suitable available match found. Review availability or adjust the trip.");}catch(e){setSuggestionMessage(e instanceof Error?e.message:"Suggestions unavailable");}finally{setSuggesting(false);}},500);return()=>clearTimeout(timer);
 },[origin,destination,pickupAt,returnAt,passengers]);
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setSuccess("");const formElement=event.currentTarget;const form=new FormData(formElement);const payload=Object.fromEntries(form.entries());payload.pickupAt=new Date(String(payload.pickupAt)).toISOString();if(payload.returnAt)payload.returnAt=new Date(String(payload.returnAt)).toISOString();
  try{const response=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.error||"Booking could not be saved.");setSuccess("Booking "+result.booking.reference+" created successfully.");formElement.reset();setDriverId("");setVehicleId("");setOrigin("");setDestination("");setPickupAt("");setReturnAt("");setPassengers("1");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Booking could not be saved.");}finally{setBusy(false);}
 }
 const driverReason=driverSuggestions.find(x=>x.id===driverId)?.reason,vehicleReason=vehicleSuggestions.find(x=>x.id===vehicleId)?.reason;
 return <form className="bookingForm" lang="en-US" onSubmit={submit}>
  <div className="formSectionTitle">Trip details</div><div className="formGrid">
   <label className="field full">Customer <select name="customerId" required defaultValue=""><option value="" disabled>Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label className="field">Pickup location<input name="origin" required placeholder="e.g. Jeddah Airport" value={origin} onChange={e=>setOrigin(e.target.value)}/></label>
   <label className="field">Destination<input name="destination" required placeholder="e.g. Makkah Hotel" value={destination} onChange={e=>setDestination(e.target.value)}/></label>
   <label className="field">Pickup date & time<input name="pickupAt" type="datetime-local" lang="en-US" required value={pickupAt} onChange={e=>setPickupAt(e.target.value)}/></label>
   <label className="field">Return date & time <span className="optionalLabel">Optional</span><input name="returnAt" type="datetime-local" lang="en-US" value={returnAt} onChange={e=>setReturnAt(e.target.value)}/></label>
   <label className="field">Passengers<input name="passengers" type="number" min="1" max="200" value={passengers} onChange={e=>setPassengers(e.target.value)} required/></label>
   <label className="field">Booking status<select name="status" defaultValue="DRAFT"><option value="DRAFT">Draft</option><option value="CONFIRMED">Confirmed</option></select></label>
  </div>
  <div className="formSectionTitle">Intelligent trip recommendations <span className="optionalLabel">{suggesting?"Checking availability…":"Review before saving"}</span></div>
  <div className="formAlert" style={{background:"#eef4ee",border:"1px solid #d5e2d5",color:"#31543b"}}>{suggestionMessage}</div>
  <div className="formGrid">
   <label className="field">Recommended vehicle<select name="vehicleId" value={vehicleId} onChange={e=>setVehicleId(e.target.value)}><option value="">Not assigned</option>{vehicleSuggestions.map(v=><option key={v.id} value={v.id}>{v.registration} · {v.type} · capacity {v.capacity} · score {v.score}</option>)}{vehicles.filter(v=>!vehicleSuggestions.some(s=>s.id===v.id)).map(v=><option key={v.id} value={v.id}>{v.registration} · {v.type} · capacity {v.capacity} (not recommended)</option>)}</select><span className="fieldHint">{vehicleReason||"Best fit considers capacity, schedule conflicts and utilization."}</span></label>
   <label className="field">Recommended driver<select name="driverId" value={driverId} onChange={e=>setDriverId(e.target.value)}><option value="">Not assigned</option>{driverSuggestions.map(d=><option key={d.id} value={d.id}>{d.name} · score {d.score}</option>)}{drivers.filter(d=>!driverSuggestions.some(s=>s.id===d.id)).map(d=><option key={d.id} value={d.id}>{d.name} (not recommended)</option>)}</select><span className="fieldHint">{driverReason||"Best fit considers route experience, workload and schedule conflicts."}</span></label>
  </div>
  <div className="formSectionTitle">Charges & notes</div><div className="formGrid">
   <label className="field">Customer charge / revenue (SAR)<input name="revenue" type="number" min="0" step="0.01" placeholder="0.00"/></label>
   <label className="field">Estimated operating cost (SAR)<input name="estimatedCost" type="number" min="0" step="0.01" placeholder="0.00"/></label>
   <label className="field">Driver commission (SAR)<input name="driverCommissionAmount" type="number" value={driverCommissionAmount} readOnly placeholder="Auto-calculated from route"/><span className="fieldHint">{driverCommissionAmount?"Automatically calculated from the selected route.":"Enter a supported route to calculate commission."}</span></label>
   <label className="field full">Trip notes<textarea name="notes" rows={3} placeholder="Special instructions, luggage, waiting time, etc."/></label>
  </div>
  {error&&<div className="formAlert errorAlert">{error}</div>}{success&&<div className="formAlert successAlert">{success}</div>}
  <div className="formActions"><span>Assignments are recommendations and remain editable.</span><button type="submit" disabled={busy}>{busy?"Saving booking…":"Create booking"}</button></div>
 </form>;
}