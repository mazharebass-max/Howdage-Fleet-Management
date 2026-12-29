"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
const stages=[
 {key:"PLANNED",label:"Booking confirmed"},
 {key:"VEHICLE_DEPARTED",label:"Vehicle departed station"},
 {key:"AT_PICKUP",label:"Arrived at pickup"},
 {key:"PASSENGER_ONBOARD",label:"Passenger onboard"},
 {key:"PASSENGER_DROPPED",label:"Passenger dropped off"},
 {key:"RETURNING",label:"Return journey started"},
 {key:"RETURNED_TO_STATION",label:"Returned to station"}
] as const;
const odometerStages=["VEHICLE_DEPARTED","AT_PICKUP","PASSENGER_DROPPED","RETURNED_TO_STATION"];
const labels:Record<string,string>={VEHICLE_DEPARTED:"Record departure from station",AT_PICKUP:"Confirm arrival at pickup",PASSENGER_ONBOARD:"Confirm passenger onboard",PASSENGER_DROPPED:"Confirm passenger drop-off",RETURNING:"Start return journey",RETURNED_TO_STATION:"Confirm arrival at station"};
export default function TripWorkflow({bookingId,workflowStage,status}:{bookingId:string;workflowStage:string;status:string}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const index=stages.findIndex(s=>s.key===workflowStage);const next=stages[index+1];
 async function advance(){
  if(!next)return;
  let odometer:string|undefined;
  if(odometerStages.includes(next.key as typeof odometerStages[number])){
   const value=window.prompt("Enter the vehicle odometer reading (km) for this stage:");
   if(value===null)return;
   if(!value.trim()||!Number.isFinite(Number(value))||Number(value)<0){setError("A valid odometer reading is required.");return;}
   odometer=value;
  }
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/bookings/"+bookingId+"/stage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({stage:next.key,odometer})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to update trip.");
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to update trip.");}finally{setBusy(false);}
 }
 const closed=workflowStage==="RETURNED_TO_STATION"||status==="CANCELLED"||status==="COMPLETED";
 return <div className="tripWorkflow" style={{minWidth:230}}>
  <div style={{display:"grid",gap:5,marginBottom:9}}>
   {stages.map((stage,i)=><div key={stage.key} style={{display:"flex",alignItems:"center",gap:7,fontSize:11,color:i<=index?"#315b42":"#929b92",fontWeight:i===index?700:400}}>
    <span style={{width:17,height:17,borderRadius:20,display:"inline-flex",alignItems:"center",justifyContent:"center",background:i<index?"#dceadd":i===index?"#315b42":"#edf0ed",color:i===index?"white":"#52705a",fontSize:10,flexShrink:0}}>{i<index?"✓":i+1}</span>{stage.label}
   </div>)}
  </div>
  {!closed&&status!=="DRAFT"&&next&&<button type="button" className="secondaryBtn invoiceConvertBtn" onClick={advance} disabled={busy}>{busy?"Updating…":labels[next.key]}</button>}
  {status==="DRAFT"&&<span className="mutedCell">Confirm booking before operations begin.</span>}
  {(workflowStage==="RETURNED_TO_STATION"||status==="COMPLETED")&&<span className="statusPill confirmed">Operation closed · Vehicle returned</span>}
  {error&&<div className="mutedCell" style={{color:"#a33",marginTop:5}}>{error}</div>}
 </div>;
}
