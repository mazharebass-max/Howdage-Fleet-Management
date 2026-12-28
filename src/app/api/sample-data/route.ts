import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const vehicleSpecs = [
  ["Toyota Camry","SEDAN",4],["Hyundai Sonata","SEDAN",4],["Toyota Corolla","SEDAN",4],["Hyundai Staria","VAN",7],
  ["Toyota Hiace","VAN",12],["Toyota Hiace","VAN",14],["Hyundai H1","VAN",8],["GMC Yukon","SUV",7],
  ["Toyota Fortuner","SUV",7],["Chevrolet Tahoe","SUV",7],["Toyota Coaster","COASTER",22],["Toyota Coaster","COASTER",23],
  ["Mercedes Sprinter","VAN",16],["Nissan Urvan","VAN",14],["Toyota Camry","SEDAN",4],["Hyundai Staria","VAN",7],
  ["Kia Carnival","VAN",7],["Toyota Hiace","VAN",12],["Toyota Coaster","COASTER",25],["Mercedes Sprinter","VAN",18]
] as const;

const routes = [
  ["Makkah","Jeddah Airport",2,480],["Jeddah Airport","Makkah",3,450],["Makkah","Madinah",4,1250],
  ["Madinah","Makkah",5,1250],["Madinah","Jeddah Airport",2,1150],["Jeddah Airport","Madinah",3,1150],
  ["Makkah Hotel","Jeddah Airport",2,420],["Jeddah Airport","Makkah Hotel",3,420],["Makkah","Madinah Hotel",6,1300],
  ["Madinah Hotel","Makkah",7,1300],["Jeddah Airport","Makkah",8,460],["Makkah","Jeddah Airport",9,460],
  ["Madinah","Jeddah Airport",10,1100],["Jeddah Airport","Madinah",11,1100],["Makkah","Jeddah Airport",12,500],
  ["Makkah","Madinah",13,1280],["Madinah","Makkah",14,1280],["Jeddah Airport","Makkah",15,450],
  ["Makkah","Jeddah Airport",16,450],["Madinah","Jeddah Airport",17,1120],["Jeddah Airport","Madinah",18,1120],
  ["Makkah","Madinah",19,1320],["Madinah","Makkah",20,1320],["Jeddah Airport","Makkah",21,470],
  ["Makkah","Jeddah Airport",22,470],["Madinah","Jeddah Airport",23,1150],["Jeddah Airport","Madinah",24,1150],
  ["Makkah","Madinah",25,1350],["Madinah","Makkah",26,1350],["Makkah","Jeddah Airport",27,490]
] as const;

function commission(from: string, to: string) {
  const a = from.toLowerCase(), b = to.toLowerCase();
  if ((a.includes("makkah") && b.includes("jeddah")) || (b.includes("makkah") && a.includes("jeddah"))) return 30;
  if ((a.includes("madinah") && (b.includes("makkah") || b.includes("jeddah"))) || (b.includes("madinah") && (a.includes("makkah") || a.includes("jeddah")))) return 70;
  return 0;
}

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (session.role !== "SUPER_ADMIN" && session.role !== "ADMIN") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });

  try {
    const result = await prisma.$transaction(async tx => {
      const existingDemoTrips = await tx.booking.count({ where: { reference: { startsWith: "HDG-DEMO-TRIP-" } } });
      if (existingDemoTrips > 0) {
        const vehicles = await tx.vehicle.count({ where: { registration: { startsWith: "HDG-DEMO-" } } });
        return { alreadyLoaded: true, vehicles, trips: existingDemoTrips };
      }

      const vehicleIds: string[] = [];
      for (let i = 0; i < vehicleSpecs.length; i++) {
        const [type, category, capacity] = vehicleSpecs[i];
        const registration = `HDG-DEMO-${String(i + 1).padStart(2, "0")}`;
        const v = await tx.vehicle.upsert({
          where: { registration },
          update: { type: `${type} · ${category}`, capacity, active: true },
          create: { registration, type: `${type} · ${category}`, capacity, active: true }
        });
        vehicleIds.push(v.id);
      }

      const customerIds: string[] = [];
      for (let i = 1; i <= 8; i++) {
        const name = `Demo Travel Partner ${String(i).padStart(2, "0")}`;
        let customer = await tx.customer.findFirst({ where: { name } });
        if (!customer) customer = await tx.customer.create({ data: { name, phone: `+9665000000${String(i).padStart(2, "2")}`, email: `demo.customer${i}@example.com`, address: "Saudi Arabia" } });
        customerIds.push(customer.id);
      }

      const driverIds: string[] = [];
      for (let i = 1; i <= 20; i++) {
        const name = `Demo Driver ${String(i).padStart(2, "0")}`;
        let driver = await tx.driver.findFirst({ where: { name } });
        if (!driver) driver = await tx.driver.create({ data: { name, phone: `+9665500000${String(i).padStart(2, "2")}`, licenseNo: `HDG-DEMO-LIC-${String(i).padStart(2, "2")}` } });
        driverIds.push(driver.id);
      }

      const base = new Date();
      base.setUTCHours(0, 0, 0, 0);
      for (let i = 0; i < routes.length; i++) {
        const [origin, destination, hour, revenue] = routes[i];
        const day = i < 15 ? 0 : 1;
        const slot = i % 15;
        const pickupAt = new Date(base.getTime() + day * 86400000 + (5 + slot) * 3600000);
        const returnAt = new Date(pickupAt.getTime() + ((origin.includes("Madinah") || destination.includes("Madinah")) ? 5 : 2) * 3600000);
        const vehicleIndex = i % 20;
        const driverIndex = i % 20;
        const reference = `HDG-DEMO-TRIP-${String(i + 1).padStart(3, "0")}`;
        const booking = await tx.booking.create({
          data: {
            reference, customerId: customerIds[i % customerIds.length],
            vehicleId: vehicleIds[vehicleIndex], driverId: driverIds[driverIndex],
            origin, destination, pickupAt, returnAt, passengers: [2,3,4,6,8,10,12][i % 7],
            status: "CONFIRMED", revenue: revenue.toFixed(2),
            estimatedCost: (revenue * 0.58).toFixed(2),
            notes: "SAMPLE DATA — created for Howdage fleet planning and demonstration."
          }
        });
        const amount = commission(origin, destination);
        if (amount > 0) await tx.driverCommission.create({
          data: { reference: `HDG-DEMO-COM-${String(i + 1).padStart(3, "0")}`, bookingId: booking.id, driverId: driverIds[driverIndex], amount: amount.toFixed(2), notes: "Sample route-based driver commission." }
        });
      }
      await tx.auditLog.create({
        data: { userId: session.id, action: "CREATE_SAMPLE_DATA", entity: "DemoDataset", details: { vehicles: 20, trips: 30, customers: 8, drivers: 20 } }
      });
      return { alreadyLoaded: false, vehicles: 20, trips: 30, customers: 8, drivers: 20 };
    });
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ error: "Sample data could not be created. Please check the database and try again." }, { status: 500 });
  }
}
