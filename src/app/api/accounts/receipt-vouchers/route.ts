import { NextRequest,NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
const schema=z.object({
 receiptDate:z.string().min(10),method:z.enum(["CASH","BANK"]),party:z.string().trim().min(2).max(120),
 cashBankAccountId:z.string().min(1),creditAccountId:z.string().min(1),amount:z.coerce.number().positive().max(9999999999),
 description:z.string().trim().min(3).max(240),receiptReference:z.string().max(100).optional(),
 receiptKind:z.enum(["CUSTOMER_PAYMENT","ADVANCE","OTHER"]).default("CUSTOMER_PAYMENT"),
 customerId:z.string().optional(),invoiceId:z.string().optional()
});
export async function GET(request:NextRequest){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 const customerId=request.nextUrl.searchParams.get("customerId");
 if(!customerId)return NextResponse.json({invoices:[]});
 const invoices=await prisma.salesInvoice.findMany({where:{customerId,status:{in:["UNPAID","PARTIALLY_PAID"]}},orderBy:{invoiceDate:"asc"},select:{id:true,invoiceNumber:true,invoiceDate:true,subtotal:true,vatAmount:true,total:true,paidAmount:true,status:true}});
 return NextResponse.json({invoices:invoices.map(i=>({...i,subtotal:Number(i.subtotal),vatAmount:Number(i.vatAmount),total:Number(i.total),paidAmount:Number(i.paidAmount),outstanding:Math.round((Number(i.total)-Number(i.paidAmount))*100)/100}))});
}
export async function POST(request:NextRequest){
 const session=await getSession();if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role))return NextResponse.json({error:"Your role cannot post receipt vouchers."},{status:403});
 const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Complete all required receipt voucher fields with a valid amount."},{status:400});
 const d=parsed.data,code=d.method==="CASH"?"1000":"1010";
 const [cashBank,creditAccount]=await Promise.all([prisma.account.findFirst({where:{id:d.cashBankAccountId,active:true}}),prisma.account.findFirst({where:{id:d.creditAccountId,active:true}})]);
 if(!cashBank||cashBank.code!==code||cashBank.type!=="ASSET")return NextResponse.json({error:"Select the correct active cash or bank ledger."},{status:400});
 if(!creditAccount||creditAccount.id===cashBank.id||!["ASSET","LIABILITY","REVENUE"].includes(creditAccount.type))return NextResponse.json({error:"Select an active receivable, customer advance or income account."},{status:400});
 if(d.invoiceId&&creditAccount.code!=="1100")return NextResponse.json({error:"Invoice receipts must be credited to Accounts Receivable."},{status:400});
 const cents=Math.round(d.amount*100),date=new Date(d.receiptDate+"T12:00:00.000Z");if(Number.isNaN(date.getTime()))return NextResponse.json({error:"Invalid receipt date."},{status:400});
 const reference="RV-"+date.toISOString().slice(0,10).replaceAll("-","")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
 try{
  const entry=await prisma.$transaction(async tx=>{
   let invoice=null;
   if(d.invoiceId){
    invoice=await tx.salesInvoice.findUnique({where:{id:d.invoiceId},include:{customer:true}});
    if(!invoice)return Promise.reject(new Error("Invoice not found."));
    const outstanding=Math.round((Number(invoice.total)-Number(invoice.paidAmount))*100);
    if(cents>outstanding)return Promise.reject(new Error("Receipt amount exceeds the selected invoice's outstanding balance."));
    if(d.customerId&&invoice.customerId!==d.customerId)return Promise.reject(new Error("Selected invoice does not belong to the selected customer."));
    if(invoice.customer.name.toLowerCase()!==d.party.toLowerCase())return Promise.reject(new Error("Selected invoice does not belong to the named customer."));
   }
   const amount=new Prisma.Decimal(cents).div(100);
   const created=await tx.journalEntry.create({data:{reference,entryDate:date,description:"Receipt from "+d.party+" — "+d.description+(d.receiptReference?" | Ref: "+d.receiptReference:""),status:"POSTED",totalDebit:amount,totalCredit:amount,createdById:session.id,postedById:session.id,postedAt:new Date(),lines:{create:[{accountId:cashBank.id,debit:amount,credit:0,description:d.method+" receipt from "+d.party},{accountId:creditAccount.id,debit:0,credit:amount,description:invoice?"Payment allocated to "+invoice.invoiceNumber:d.receiptKind==="ADVANCE"?"Customer advance received":d.receiptKind==="CUSTOMER_PAYMENT"?"Customer receipt — "+d.party:"Receipt — "+d.party}]}}});
   if(invoice){
    await tx.receiptAllocation.create({data:{receiptJournalEntryId:created.id,invoiceId:invoice.id,amount}});
    const paid=Math.round((Number(invoice.paidAmount)+cents/100)*100)/100;
    await tx.salesInvoice.update({where:{id:invoice.id},data:{paidAmount:new Prisma.Decimal(paid),status:paid>=Number(invoice.total)?"PAID":"PARTIALLY_PAID"}});
   }
   await tx.auditLog.create({data:{userId:session.id,action:"POST",entity:"ReceiptVoucher",entityId:created.id,details:{reference,method:d.method,party:d.party,amount:cents/100,cashBankAccount:cashBank.code,creditAccount:creditAccount.code,receiptKind:d.receiptKind,invoiceId:d.invoiceId||null}}});
   return created;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return NextResponse.json({ok:true,reference:entry.reference},{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error&&e.message!=="Transaction failed"?e.message:"Unable to post receipt voucher. No ledger entry was posted."},{status:400});}
}
