import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";
const schema=z.object({
 saleType:z.enum(["CASH","CREDIT"]),
 vatTreatment:z.enum(["STANDARD","ZERO_RATED","EXEMPT","OUT_OF_SCOPE"]),
 paymentAccountId:z.string().optional(),
 customerId:z.string().optional()
});
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const session=await getSession(); if(!session)return NextResponse.json({error:"Please sign in again."},{status:401});
 if(!["SUPER_ADMIN","ADMIN","FINANCE"].includes(session.role))return NextResponse.json({error:"Finance, Admin or Super Admin access is required to issue a sales invoice."},{status:403});
 const {id}=await params; const parsed=schema.safeParse(await request.json());
 if(!parsed.success)return NextResponse.json({error:"Choose a valid sale type and VAT treatment."},{status:400});
 const d=parsed.data;
 try{
  const booking=await prisma.booking.findUnique({where:{id},include:{customer:true,invoice:true}});
  if(!booking)return NextResponse.json({error:"Booking not found."},{status:404});
  if(booking.status!=="COMPLETED")return NextResponse.json({error:"Only completed bookings can be converted into a sales invoice."},{status:400});
  if(booking.invoice)return NextResponse.json({error:"This booking has already been invoiced: "+booking.invoice.invoiceNumber},{status:409});
  const subtotal=Number(booking.revenue||0);
  if(!Number.isFinite(subtotal)||subtotal<=0)return NextResponse.json({error:"Enter a customer charge greater than zero in the booking before invoicing."},{status:400});
  let cashBank=null;
  let invoiceCustomer=booking.customer;
  if(d.saleType==="CREDIT"){
   if(!d.customerId)return NextResponse.json({error:"Select the customer to assign this credit sale."},{status:400});
   const selectedCustomer=await prisma.customer.findFirst({where:{id:d.customerId,active:true}});
   if(!selectedCustomer)return NextResponse.json({error:"Select a valid active credit customer."},{status:400});
   invoiceCustomer=selectedCustomer;
  }
  if(d.saleType==="CASH"){
   if(!d.paymentAccountId)return NextResponse.json({error:"Select the cash or bank account for a cash sale."},{status:400});
   cashBank=await prisma.account.findFirst({where:{id:d.paymentAccountId,active:true}});
   if(!cashBank||cashBank.type!=="ASSET"||!["1000","1010"].includes(cashBank.code))return NextResponse.json({error:"Select an active cash or bank ledger."},{status:400});
  }
  const rate=d.vatTreatment==="STANDARD"?15:0;
  const vat=Math.round(subtotal*rate)/100;
  const total=Math.round((subtotal+vat)*100)/100;
  const invoiceDate=new Date();
  const datePart=invoiceDate.toISOString().slice(0,10).replaceAll("-","");
  const invoiceNumber="SI-"+datePart+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
  const result=await prisma.$transaction(async tx=>{
   const [ar,revenue,vatAccount]=await Promise.all([
    tx.account.upsert({where:{code:"1100"},update:{},create:{code:"1100",name:"Accounts receivable",type:"ASSET",system:true}}),
    tx.account.upsert({where:{code:"4000"},update:{},create:{code:"4000",name:"Transport service revenue",type:"REVENUE",system:true}}),
    tx.account.upsert({where:{code:"2100"},update:{},create:{code:"2100",name:"VAT payable",type:"LIABILITY",system:true}})
   ]);
   const journalReference="SINV-"+datePart+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
   const debitAccount=d.saleType==="CASH"?cashBank!:ar;
   const journal=await tx.journalEntry.create({data:{
    reference:journalReference,entryDate:invoiceDate,description:"Sales invoice "+invoiceNumber+" · Customer "+invoiceCustomer.name+" · Booking "+booking.reference,
    status:"POSTED",totalDebit:new Prisma.Decimal(total),totalCredit:new Prisma.Decimal(total),createdById:session.id,postedById:session.id,postedAt:invoiceDate,
    lines:{create:[
     {accountId:debitAccount.id,debit:new Prisma.Decimal(total),credit:0,description:d.saleType==="CASH"?"Cash sale "+invoiceNumber:"Customer receivable "+invoiceNumber},
     {accountId:revenue.id,debit:0,credit:new Prisma.Decimal(subtotal),description:"Transport service revenue · "+booking.reference},
     ...(vat>0?[{accountId:vatAccount.id,debit:0,credit:new Prisma.Decimal(vat),description:"Output VAT 15% · "+invoiceNumber}]:[])
    ]}
   }});
   const invoice=await tx.salesInvoice.create({data:{
    invoiceNumber,bookingId:booking.id,customerId:invoiceCustomer.id,invoiceDate,saleType:d.saleType,vatTreatment:d.vatTreatment,
    vatRate:new Prisma.Decimal(rate),subtotal:new Prisma.Decimal(subtotal),vatAmount:new Prisma.Decimal(vat),total:new Prisma.Decimal(total),
    paidAmount:new Prisma.Decimal(d.saleType==="CASH"?total:0),status:d.saleType==="CASH"?"PAID":"UNPAID",
    journalEntryId:journal.id,description:"Transport service: "+booking.origin+" to "+booking.destination
   }});
   await tx.auditLog.create({data:{userId:session.id,action:"CREATE",entity:"SalesInvoice",entityId:invoice.id,details:{invoiceNumber,bookingReference:booking.reference,customer:invoiceCustomer.name,saleType:d.saleType,vatTreatment:d.vatTreatment,vatRate:rate,subtotal,vatAmount:vat,total}}});
   return invoice;
  });
  return NextResponse.json({ok:true,invoice:{id:result.id,invoiceNumber:result.invoiceNumber,total:Number(result.total),status:result.status}},{status:201});
 }catch{return NextResponse.json({error:"Unable to create the sales invoice. No invoice was posted."},{status:500});}
}
