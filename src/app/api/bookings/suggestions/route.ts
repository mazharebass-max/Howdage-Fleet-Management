import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function place(s: string) { const v=norm(s); if (/\b(makkah|mecca|mka)\b/.test(v)) return "makkah"; if (/\b(jeddah|jed|kaia)\b/.test(v)||v.includes("jeddah airport")||v.includes("king abdulaziz international airport")) return "jeddah"; if (/\b(madinah|madina|medina)\b/.test(v)) return "madinah"; return v; }
function durationHours(a:string,b:string) { const x=place(a),y=place(b); if(x===y)return 1.5; const pair=[x,y].sort().join("-"); if(pair==="jeddah-makkah")return 2.5; if(pair==="jeddah-madinah"||pair==="makkah-madinah")return 4.5; return 2; }
function overlaps(a:Date,b:Date,c:Date,d:Date){return a.getTime()<d.getTime()&&c.getTime()<b.getTime();}
export async function POST(request:NextRequest){
 const session=await getSession(); if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 try{
  const body=await request.json(); const origin=String(body.origin||"").trim(),destination=String(body.destination||"").trim(),pickupAt=new Date(body.pickupAt),passengers=Number(body.passengers||1);
  if(origin.length<2||destination.length<2||!Number.isFinite(pickupAt.getTime())||!Number.isInteger(passengers)||passengers<1)return NextResponse.json({error:"Enter route, pickup time and passenger count to receive suggestions."},{status:400});
  const suppliedReturn=body.returnAt?new Date(body.returnAt):null; const tripEnd=suppliedReturn&&suppliedReturn>pickupAt?suppliedReturn:new Date(pickupAt.getTime()+durationHours(origin,destination)*3600000);
  const paddedStart=new Date(pickupAt.getTime()-30*60000),paddedEnd=new Date(tripEnd.getTime()+45*60000),historyStart=new Date(pickupAt.getTime()-90*86400000),horizonEnd=new Date(pickupAt.getTime()+14*86400000);
  const [vehicles,drivers,bookings]=await Promise.all([
   prisma.vehicle.findMany({where:{active:true},orderBy:{registration:"asc"}}),
   prisma.driver.findMany({where:{active:true},orderBy:{name:"asc"}}),
   prisma.booking.findMany({where:{pickupAt:{gte:historyStart,lte:horizonEnd},status:{in:["CONFIRMED","DISPATCHED","COMPLETED"]}},select:{origin:true,destination:true,pickupAt:true,returnAt:true,status:true,vehicleId:true,driverId:true}})
  ]);
  const active=bookings.filter(b=>b.status!=="COMPLETED"),key=[place(origin),place(destination)].sort().join("|");
  const driversOut=drivers.map(d=>{
   const assigned=active.filter(b=>b.driverId===d.id),conflict=assigned.some(b=>overlaps(paddedStart,paddedEnd,b.pickupAt,new Date((b.returnAt||new Date(b.pickupAt.getTime()+durationHours(b.origin,b.destination)*3600000)).getTime()+45*60000)));
   const routeCount=bookings.filter(b=>b.driverId===d.id&&[place(b.origin),place(b.destination)].sort().join("|")===key).length;
   const load=assigned.filter(b=>b.pickupAt>=new Date(pickupAt.getTime()-86400000)&&b.pickupAt<=horizonEnd).length;
   return {id:d.id,name:d.name,score:conflict?-1:100-load*18+Math.min(routeCount,5)*5,conflict,reason:conflict?"Already assigned during this trip":routeCount?"Has handled this route "+routeCount+" time(s); "+load+" upcoming assignment(s)":load+" upcoming assignment(s); available for this time"};
  }).filter(x=>!x.conflict).sort((a,b)=>b.score-a.score).slice(0,5);
  const vehiclesOut=vehicles.map(v=>{
   const assigned=active.filter(b=>b.vehicleId===v.id),conflict=assigned.some(b=>overlaps(paddedStart,paddedEnd,b.pickupAt,new Date((b.returnAt||new Date(b.pickupAt.getTime()+durationHours(b.origin,b.destination)*3600000)).getTime()+45*60000)));
   const routeCount=bookings.filter(b=>b.vehicleId===v.id&&[place(b.origin),place(b.destination)].sort().join("|")===key).length;
   const load=assigned.filter(b=>b.pickupAt>=new Date(pickupAt.getTime()-86400000)&&b.pickupAt<=horizonEnd).length,fit=v.capacity>=passengers;
   return {id:v.id,registration:v.registration,type:v.type,capacity:v.capacity,score:!conflict&&fit?100-(v.capacity-passengers)*2-load*18+Math.min(routeCount,5)*3:-1,conflict,reason:conflict?"Already assigned during this trip":!fit?"Capacity "+v.capacity+" is below "+passengers+" passengers":routeCount?"Suitable capacity; used on this route "+routeCount+" time(s); "+load+" upcoming trip(s)":"Suitable capacity; "+load+" upcoming trip(s)"};
  }).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).slice(0,5);
  return NextResponse.json({drivers:driversOut,vehicles:vehiclesOut,estimatedDurationHours:durationHours(origin,destination),bufferMinutes:45});
 }catch{return NextResponse.json({error:"Unable to calculate trip suggestions."},{status:500});}
}