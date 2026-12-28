import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
const types=["ASSET","LIABILITY","EQUITY","REVENUE","EXPENSE"] as const;
type AccountKind=typeof types[number];
const schema=z.object({name:z.string().trim().min(2).max(100),type:z.enum(types).optional()});
const canManage=(role:string)=>["SUPER_ADMIN","ADMIN","FINANCE"].includes(role);
function inferNature(name:string):{type:AccountKind;confidence:"high"|"medium"|"low"}{
 const n=name.toLowerCase();
 const rules:{type:AccountKind;words:string[]}[]=[
  {type:"ASSET",words:["cash","bank","petty cash","receivable","accounts receivable","customer balance","prepaid","deposit","vehicle","motor","bus","car","equipment","furniture","computer","inventory","stock","fixed asset","accumulated depreciation","advance to supplier","security deposit"]},
  {type:"LIABILITY",words:["payable","accounts payable","supplier balance","vat payable","tax payable","withholding tax","loan","borrow","accrued","customer advance","deferred revenue","commission payable","salary payable","end of service","provision"]},
  {type:"EQUITY",words:["capital","owner equity","share capital","retained earning","current year profit","drawings","reserves"]},
  {type:"REVENUE",words:["revenue","income","sales","transport service","trip income","rental income","commission income","service fee","other operating income","profit on sale"]},
  {type:"EXPENSE",words:["expense","cost","fuel","diesel","petrol","maintenance","repair","driver","salary","wage","rent","insurance","depreciation","bank charge","commission","accommodation","toll","salik","parking","marketing","advertising","telephone","internet","office","utilities","electricity","water","travel","ticket","meal","fine","penalty","hired transport","subcontract"]},
 ];
 for(const rule of rules){if(rule.words.some(w=>n.includes(w)))return {type:rule.type,confidence:"high"};}
 return {type:"EXPENSE",confidence:"low"};
}
function range(type:AccountKind){return type==="ASSET"?[1000,1990]:type==="LIABILITY"?[2000,2990]:type==="EQUITY"?[3000,3990]:type==="REVENUE"?[4000,4990]:[5000,6990];}
async function nextCode(type:AccountKind){
 const [start,end]=range(type);
 const existing=await prisma.account.findMany({where:{code:{gte:String(start),lte:String(end)}},select:{code:true}});
 const used=new Set(existing.map(a=>Number(a.code)));
 for(let n=start;n<=end;n+=10)if(!used.has(n))return String(n);
 throw new Error("No unused account code remains in this account range. Please contact the system administrator.");
}
export async function GET(request:NextRequest){
 const session=await getSession();
 if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 const name=request.nextUrl.searchParams.get("name")||"";
 const suggestion=inferNature(name);
 const requested=request.nextUrl.searchParams.get("type");
 const selected=types.includes(requested as AccountKind)?requested as AccountKind:suggestion.type;
 let code:string|null=null;
 if(name.trim().length>=2){try{code=await nextCode(selected);}catch{}}
 return NextResponse.json({type:selected,confidence:suggestion.confidence,code});
}
export async function POST(request:NextRequest){
 const session=await getSession();
 if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!canManage(session.role))return NextResponse.json({error:"Finance, Admin or Super Admin access is required to add accounts."},{status:403});
 const parsed=schema.safeParse(await request.json());
 if(!parsed.success)return NextResponse.json({error:parsed.error.issues[0]?.message||"Enter a valid account name."},{status:400});
 const {name}=parsed.data;
 const nature=inferNature(name);
 const type=parsed.data.type||nature.type;
 try{
  const account=await prisma.$transaction(async tx=>{
   const [start,end]=range(type);
   const existing=await tx.account.findMany({where:{code:{gte:String(start),lte:String(end)}},select:{code:true}});
   const used=new Set(existing.map(a=>Number(a.code)));
   let code:string|undefined;
   for(let n=start;n<=end;n+=10){if(!used.has(n)){code=String(n);break;}}
   if(!code)throw new Error("No unused account code remains in this account range.");
   return tx.account.create({data:{code,name,type,system:false,active:true}});
  },{isolationLevel:"Serializable"});
  await prisma.auditLog.create({data:{userId:session.id,action:"CREATE",entity:"Account",entityId:account.id,details:{code:account.code,name,type,classificationConfidence:nature.confidence,autoClassified:!parsed.data.type}}});
  return NextResponse.json({ok:true,account:{id:account.id,code:account.code,name:account.name,type:account.type}},{status:201});
 }catch(error){
  if(error instanceof Error&&error.message.includes("unused account code"))return NextResponse.json({error:error.message},{status:409});
  return NextResponse.json({error:"Unable to create account. Please try again; the code may have been assigned by another user."},{status:409});
 }
}
