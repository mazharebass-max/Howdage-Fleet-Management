import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getSession} from "@/lib/session";
export const dynamic="force-dynamic";
export async function POST(_request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!["SUPER_ADMIN","ADMIN","OPERATIONS","DISPATCHER"].includes(session.role))return NextResponse.json({error:"Your role cannot complete bookings."},{status:403});
 const {id}=await params;
 try{
  const result=await prisma.$transaction(async tx=>{
   const booking=await tx.booking.findUnique({where:{id}});
   if(!booking)throw new Error("Booking not found.");
   if(!["CONFIRMED","DISPATCHED"].includes(booking.status))throw new Error("Only confirmed or dispatched bookings can be marked completed.");
   const updated=await tx.booking.update({where:{id},data:{status:"COMPLETED"}});
   await tx.auditLog.create({data:{userId:session.id,action:"COMPLETE",entity:"Booking",entityId:id,details:{reference:booking.reference,previousStatus:booking.status}}});
   return updated;
  });
  return NextResponse.json({ok:true,status:result.status});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to complete booking."},{status:400});}
}
