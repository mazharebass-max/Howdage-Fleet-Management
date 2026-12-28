import { NextRequest,NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
const schema=z.object({paymentDate:z.string().min(10),method:z.enum(["CASH","BANK"]),payee:z.string().trim().min(2).max(120),cashBankAccountId:z.string().min(1),debitAccountId:z.string().min(1),amount:z.coerce.number().positive().max(9999999999),description:z.string().trim().min(3).max(240),paymentReference:z.string().max(100).optional()});
const canPost=(role:string)=>["SUPER_ADMIN","ADMIN","FINANCE"].includes(role);
export async function POST(request:NextRequest){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!canPost(session.role))return NextResponse.json({error:"Your role cannot post payment vouchers."},{status:403});
 const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Complete all required voucher fields with a valid amount."},{status:400});
 const d=parsed.data;const [cashBank,debitAccount]=await Promise.all([prisma.account.findFirst({where:{id:d.cashBankAccountId,active:true}}),prisma.account.findFirst({where:{id:d.debitAccountId,active:true}})]);
 const requiredCode=d.method==="CASH"?"1000":"1010";
 if(!cashBank||cashBank.code!==requiredCode||cashBank.type!=="ASSET")return NextResponse.json({error:"Select the correct active cash or bank ledger account for this payment method."},{status:400});
 if(!debitAccount||!(["EXPENSE","LIABILITY"].includes(debitAccount.type)))return NextResponse.json({error:"The debit account must be an active expense or liability account."},{status:400});
 if(cashBank.id===debitAccount.id)return NextResponse.json({error:"Cash/bank and debit accounts must be different."},{status:400});
 const amount=Math.round(d.amount*100);const date=new Date(d.paymentDate+"T12:00:00.000Z");if(Number.isNaN(date.getTime()))return NextResponse.json({error:"Invalid voucher date."},{status:400});
 const reference="PV-"+date.toISOString().slice(0,10).replaceAll("-","")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
 try{const entry=await prisma.$transaction(async tx=>{
  const created=await tx.journalEntry.create({data:{reference,entryDate:date,description:"Payment to "+d.payee+" — "+d.description+(d.paymentReference?" | Ref: "+d.paymentReference:""),status:"POSTED",totalDebit:new Prisma.Decimal(amount).div(100),totalCredit:new Prisma.Decimal(amount).div(100),createdById:session.id,postedById:session.id,postedAt:new Date(),lines:{create:[{accountId:debitAccount.id,debit:new Prisma.Decimal(amount).div(100),credit:0,description:"Payment to "+d.payee},{accountId:cashBank.id,debit:0,credit:new Prisma.Decimal(amount).div(100),description:d.method+" payment"+(d.paymentReference?" · "+d.paymentReference:"")}]}}});
  await tx.auditLog.create({data:{userId:session.id,action:"POST",entity:"PaymentVoucher",entityId:created.id,details:{reference,method:d.method,payee:d.payee,amount:amount/100,cashBankAccount:cashBank.code,debitAccount:debitAccount.code}}});return created;
 });return NextResponse.json({ok:true,reference:entry.reference},{status:201});}
 catch{return NextResponse.json({error:"Unable to post payment voucher. No ledger entry was posted."},{status:500});}
}