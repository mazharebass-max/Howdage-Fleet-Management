import { NextRequest,NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
const schema=z.object({receiptDate:z.string().min(10),method:z.enum(["CASH","BANK"]),party:z.string().trim().min(2).max(120),cashBankAccountId:z.string().min(1),creditAccountId:z.string().min(1),amount:z.coerce.number().positive().max(9999999999),description:z.string().trim().min(3).max(240),receiptReference:z.string().max(100).optional(),receiptKind:z.enum(["CUSTOMER_PAYMENT","ADVANCE","OTHER"]).default("CUSTOMER_PAYMENT")});
export async function POST(request:NextRequest){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role))return NextResponse.json({error:"Your role cannot post receipt vouchers."},{status:403});
 const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Complete all required receipt voucher fields with a valid amount."},{status:400});
 const d=parsed.data,code=d.method==="CASH"?"1000":"1010";
 const [cashBank,creditAccount]=await Promise.all([prisma.account.findFirst({where:{id:d.cashBankAccountId,active:true}}),prisma.account.findFirst({where:{id:d.creditAccountId,active:true}})]);
 if(!cashBank||cashBank.code!==code||cashBank.type!=="ASSET")return NextResponse.json({error:"Select the correct active cash or bank ledger."},{status:400});
 if(!creditAccount||creditAccount.id===cashBank.id||!["ASSET","LIABILITY","REVENUE"].includes(creditAccount.type))return NextResponse.json({error:"Select an active receivable, customer advance or income account."},{status:400});
 const cents=Math.round(d.amount*100),date=new Date(d.receiptDate+"T12:00:00.000Z");if(Number.isNaN(date.getTime()))return NextResponse.json({error:"Invalid receipt date."},{status:400});
 const reference="RV-"+date.toISOString().slice(0,10).replaceAll("-","")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
 try{const entry=await prisma.$transaction(async tx=>{const created=await tx.journalEntry.create({data:{reference,entryDate:date,description:"Receipt from "+d.party+" — "+d.description+(d.receiptReference?" | Ref: "+d.receiptReference:""),status:"POSTED",totalDebit:new Prisma.Decimal(cents).div(100),totalCredit:new Prisma.Decimal(cents).div(100),createdById:session.id,postedById:session.id,postedAt:new Date(),lines:{create:[{accountId:cashBank.id,debit:new Prisma.Decimal(cents).div(100),credit:0,description:d.method+" receipt from "+d.party},{accountId:creditAccount.id,debit:0,credit:new Prisma.Decimal(cents).div(100),description:d.receiptKind==="ADVANCE"?"Customer advance received":d.receiptKind==="CUSTOMER_PAYMENT"?"Customer receipt — "+d.party:"Receipt — "+d.party}]}}});await tx.auditLog.create({data:{userId:session.id,action:"POST",entity:"ReceiptVoucher",entityId:created.id,details:{reference,method:d.method,party:d.party,amount:cents/100,cashBankAccount:cashBank.code,creditAccount:creditAccount.code,receiptKind:d.receiptKind}}});return created;});return NextResponse.json({ok:true,reference:entry.reference},{status:201});}
 catch{return NextResponse.json({error:"Unable to post receipt voucher. No ledger entry was posted."},{status:500});}
}