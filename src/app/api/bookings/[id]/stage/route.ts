import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const sequence = ["PLANNED","VEHICLE_DEPARTED","AT_PICKUP","PASSENGER_ONBOARD","PASSENGER_DROPPED","RETURNING","RETURNED_TO_STATION"] as const;
type Stage = typeof sequence[number];
const timestampField: Record<Exclude<Stage,"PLANNED">, string> = {
  VEHICLE_DEPARTED:"vehicleDepartedAt", AT_PICKUP:"pickupArrivedAt",
  PASSENGER_ONBOARD:"passengerBoardedAt", PASSENGER_DROPPED:"passengerDroppedAt",
  RETURNING:"returnStartedAt", RETURNED_TO_STATION:"stationReturnedAt"
};
export async function POST(request: NextRequest,{params}:{params:Promise<{id:string}>}) {
  const session=await getSession();
  if(!session) return NextResponse.json({error:"Please sign in again."},{status:401});
  if(!["SUPER_ADMIN","ADMIN","OPERATIONS","DISPATCHER"].includes(session.role)) return NextResponse.json({error:"Your role cannot update trip operations."},{status:403});
  const {id}=await params;
  try {
    const body=await request.json();
    const odometer=body.odometer===undefined||body.odometer===""?null:Number(body.odometer);
    if(odometer!==null&&(!Number.isFinite(odometer)||odometer<0)) return NextResponse.json({error:"Enter a valid odometer reading."},{status:400});
    const result=await prisma.$transaction(async tx=>{
      const booking=await tx.booking.findUnique({where:{id}});
      if(!booking) throw new Error("Booking not found.");
      if(!["CONFIRMED","DISPATCHED"].includes(booking.status)) throw new Error("Only confirmed or dispatched bookings can progress through operations.");
      const current=booking.workflowStage as Stage;
      const index=sequence.indexOf(current);
      const requested=sequence[index+1];
      if(!requested||body.stage!==requested) throw new Error("Trip stages must be completed in sequence. Next stage: "+(requested||"Trip closed")+".");
      if(requested==="VEHICLE_DEPARTED"&&!booking.vehicleId) throw new Error("Assign a vehicle before dispatching it from the station.");
      if(requested==="VEHICLE_DEPARTED"&&!booking.driverId) throw new Error("Assign a driver before dispatching the vehicle.");
      const data:Record<string,unknown>={workflowStage:requested};
      if(requested==="VEHICLE_DEPARTED") data.status="DISPATCHED";
      if(requested!=="PLANNED") data[timestampField[requested as Exclude<Stage,"PLANNED">]]=new Date();
      if(odometer!==null){
        const odometerField:Partial<Record<Stage,string>>={VEHICLE_DEPARTED:"startOdometer",AT_PICKUP:"pickupOdometer",PASSENGER_DROPPED:"dropoffOdometer",RETURNED_TO_STATION:"endOdometer"};
        const field=odometerField[requested]; if(field)data[field]=odometer;
        const previous= requested==="AT_PICKUP"?booking.startOdometer:requested==="PASSENGER_DROPPED"?booking.pickupOdometer:requested==="RETURNED_TO_STATION"?booking.dropoffOdometer:null;
        if(previous!==null&&previous!==undefined&&odometer<previous) throw new Error("Odometer reading cannot be lower than the previous reading.");
      }
      if(requested==="RETURNED_TO_STATION") data.status="COMPLETED";
      const updated=await tx.booking.update({where:{id},data});
      await tx.auditLog.create({data:{userId:session.id,action:"TRIP_STAGE_"+requested,entity:"Booking",entityId:id,details:{reference:booking.reference,from:current,to:requested,odometer}}});
      return updated;
    });
    return NextResponse.json({ok:true,workflowStage:result.workflowStage,status:result.status});
  } catch(error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Unable to update trip stage."},{status:400});
  }
}
