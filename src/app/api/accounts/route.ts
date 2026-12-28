import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
const schema=z.object({
 code:z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9-]+$/,"Use letters, numbers or hyphens for the account code."),
 name:z.string().trim().min(2).max(100),
 type:z.enum(["ASSET","LIABILITY","EQUITY","REVENUE","EXPENSE"])
});
const canManage=(role:string)=>["SUPER_ADMIN","ADMIN","FINANCE"].includes(role);
export async function POST(request:NextRequest){
 const session=await getSession();
 if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!canManage(session.role))return NextResponse.json({error:"Finance, Admin or Super Admin access is required to add accounts."},{status:403});
 const parsed=schema.safeParse(await request.json());
 if(!parsed.success)return NextResponse.json({error:parsed.error.issues[0]?.message||"Enter a valid account code, name and classification."},{status:400});
 const {code,name,type}=parsed.data;
 try{
  const existing=await prisma.account.findUnique({where:{code}});
  if(existing)return NextResponse.json({error:"This account code already exists. Please use a different code."},{status:409});
  const account=await prisma.account.create({data:{code,name,type,system:false,active:true}});
  await prisma.auditLog.create({data:{userId:session.id,action:"CREATE",entity:"Account",entityId:account.id,details:{code,name,type}}});
  return NextResponse.json({ok:true,account:{id:account.id,code:account.code,name:account.name,type:account.type}},{status:201});
 }catch{
  return NextResponse.json({error:"Unable to create account. Please check the account code and try again."},{status:500});
 }
}
