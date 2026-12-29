import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
type RouteLeg = {label:string;origin:string;destination:string;distanceKm:number;durationMinutes:number;staticDurationMinutes:number;departureAt:string;arrivalAt:string;trafficAware:boolean};
const seconds=(value:string)=>Number(String(value||"0s").replace("s",""))||0;
async function route(origin:string,destination:string,departureAt:Date,key:string){
 const response=await fetch("https://routes.googleapis.com/directions/v2:computeRoutes",{
  method:"POST",headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,"X-Goog-FieldMask":"routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline"},
  body:JSON.stringify({origin:{address:origin},destination:{address:destination},travelMode:"DRIVE",routingPreference:"TRAFFIC_AWARE_OPTIMAL",departureTime:departureAt.toISOString(),computeAlternativeRoutes:false,routeModifiers:{avoidTolls:false,avoidHighways:false,avoidFerries:false},languageCode:"en",regionCode:"SA"})
 });
 const data=await response.json();
 if(!response.ok) throw new Error(data.error?.message||"Google Maps could not calculate this route.");
 const selected=data.routes?.[0];if(!selected)throw new Error("No driving route was found between "+origin+" and "+destination+".");
 const duration=seconds(selected.duration),staticDuration=seconds(selected.staticDuration||selected.duration);
 return {distanceKm:Number(selected.distanceMeters||0)/1000,durationMinutes:duration/60,staticDurationMinutes:staticDuration/60,polyline:selected.polyline?.encodedPolyline||null};
}
export async function POST(request:NextRequest){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 try{
  const key=process.env.GOOGLE_MAPS_API_KEY;
  const station=process.env.HOWDAGE_STATION_ADDRESS;
  if(!key)return NextResponse.json({error:"Google Maps is not configured yet. Add GOOGLE_MAPS_API_KEY in Render environment variables."},{status:503});
  if(!station)return NextResponse.json({error:"Set the exact HOWDAGE_STATION_ADDRESS in Render before calculating vehicle return routes."},{status:503});
  const body=await request.json();const pickup=String(body.origin||"").trim(),destination=String(body.destination||"").trim(),when=new Date(body.departureAt);
  if(pickup.length<3||destination.length<3||!Number.isFinite(when.getTime()))return NextResponse.json({error:"Enter valid pickup, destination and pickup date/time."},{status:400});
  const definitions=[{label:"Station to pickup (empty vehicle)",origin:station,destination:pickup},{label:"Pickup to passenger destination",origin:pickup,destination},{label:"Passenger destination to station (empty return)",origin:destination,destination:station}];
  const legs:RouteLeg[]=[];
  // The form's pickupAt is the passenger pickup appointment, not the vehicle's station departure.
  // Estimate the empty approach first, then back-calculate when the vehicle must leave the station.
  const preliminaryDeparture=new Date(when.getTime()-60*60000);
  const preliminary=await route(definitions[0].origin,definitions[0].destination,preliminaryDeparture,key);
  let stationDeparture=new Date(when.getTime()-preliminary.durationMinutes*60000);
  let first=await route(definitions[0].origin,definitions[0].destination,stationDeparture,key);
  // Reconcile the traffic-aware arrival with the booked pickup time; any early arrival is treated as waiting time.
  let firstArrival=new Date(stationDeparture.getTime()+first.durationMinutes*60000);
  if(Math.abs(firstArrival.getTime()-when.getTime())>120000){
   stationDeparture=new Date(when.getTime()-first.durationMinutes*60000);
   first=await route(definitions[0].origin,definitions[0].destination,stationDeparture,key);
   firstArrival=new Date(stationDeparture.getTime()+first.durationMinutes*60000);
  }
  legs.push({...definitions[0],...first,departureAt:stationDeparture.toISOString(),arrivalAt:firstArrival.toISOString(),trafficAware:true});
  let departure=firstArrival>when?firstArrival:when;
  for(const item of definitions.slice(1)){
   const result=await route(item.origin,item.destination,departure,key);
   const arrival=new Date(departure.getTime()+result.durationMinutes*60000);
   legs.push({...item,...result,departureAt:departure.toISOString(),arrivalAt:arrival.toISOString(),trafficAware:true});
   departure=arrival;
  }
  const totalDistanceKm=legs.reduce((sum,x)=>sum+x.distanceKm,0);
  const totalDurationMinutes=legs.reduce((sum,x)=>sum+x.durationMinutes,0);
  return NextResponse.json({station,legs,totalDistanceKm,totalDurationMinutes,returnToStationAt:departure.toISOString(),trafficAware:true,provider:"Google Maps Routes API"});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Unable to calculate the complete route."},{status:502});}
}
