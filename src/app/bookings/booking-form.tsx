"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Option = { id: string; name: string };
type VehicleOption = { id: string; registration: string; type: string; capacity: number };
export default function BookingForm({ customers, vehicles, drivers }: { customers: Option[]; vehicles: VehicleOption[]; drivers: Option[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [driverId, setDriverId] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  function calculateCommission(from: string, to: string) {
    const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    const classify = (value: string) => {
      const place = normalize(value);
      if (/\b(makkah|mecca|mka)\b/.test(place)) return "makkah";
      if (/\b(jeddah|jed|kaia)\b/.test(place) || place.includes("jeddah airport") || place.includes("king abdulaziz international airport")) return "jeddah";
      if (/\b(madinah|madina|medina)\b/.test(place)) return "madinah";
      return "";
    };
    const a = classify(from), b = classify(to);
    if (!a || !b || a === b) return "";
    if ((a === "makkah" && b === "jeddah") || (a === "jeddah" && b === "makkah")) return "30.00";
    if ((a === "madinah" && (b === "makkah" || b === "jeddah")) || (b === "madinah" && (a === "makkah" || a === "jeddah"))) return "70.00";
    return "";
  }
  const driverCommissionAmount = calculateCommission(origin, destination);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSuccess("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = Object.fromEntries(form.entries());
    payload.pickupAt = new Date(String(payload.pickupAt)).toISOString();
    if (payload.returnAt) payload.returnAt = new Date(String(payload.returnAt)).toISOString();
    try {
      const response = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Booking could not be saved.");
      setSuccess(`Booking ${result.booking.reference} created successfully.`);
      formElement.reset();
      setDriverId("");
      setOrigin("");
      setDestination("");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Booking could not be saved."); }
    finally { setBusy(false); }
  }
  return <form className="bookingForm" lang="en-US" onSubmit={submit}>
    <div className="formSectionTitle">Trip details</div>
    <div className="formGrid">
      <label className="field full">Customer <select name="customerId" required defaultValue=""><option value="" disabled>Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="field">Pickup location<input name="origin" required placeholder="e.g. Jeddah Airport" value={origin} onChange={e=>setOrigin(e.target.value)}/></label>
      <label className="field">Destination<input name="destination" required placeholder="e.g. Makkah Hotel" value={destination} onChange={e=>setDestination(e.target.value)}/></label>
      <label className="field">Pickup date & time<input name="pickupAt" type="datetime-local" lang="en-US" required/></label>
      <label className="field">Return date & time <span className="optionalLabel">Optional</span><input name="returnAt" type="datetime-local" lang="en-US"/></label>
      <label className="field">Passengers<input name="passengers" type="number" min="1" max="200" defaultValue="1" required/></label>
      <label className="field">Booking status<select name="status" defaultValue="DRAFT"><option value="DRAFT">Draft</option><option value="CONFIRMED">Confirmed</option></select></label>
    </div>
    <div className="formSectionTitle">Vehicle & driver assignment <span className="optionalLabel">Optional at booking stage</span></div>
    <div className="formGrid">
      <label className="field">Vehicle<select name="vehicleId" defaultValue=""><option value="">Not assigned</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.registration} · {v.type} · capacity {v.capacity}</option>)}</select></label>
      <label className="field">Driver<select name="driverId" value={driverId} onChange={e=>setDriverId(e.target.value)}><option value="">Not assigned</option>{drivers.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
    </div>
    <div className="formSectionTitle">Charges & notes</div>
    <div className="formGrid">
      <label className="field">Customer charge / revenue (SAR)<input name="revenue" type="number" min="0" step="0.01" placeholder="0.00"/></label>
      <label className="field">Estimated operating cost (SAR)<input name="estimatedCost" type="number" min="0" step="0.01" placeholder="0.00"/></label>
      <label className="field">Driver commission (SAR)<input name="driverCommissionAmount" type="number" value={driverCommissionAmount} readOnly placeholder="Auto-calculated from route" /><span className="fieldHint">{driverCommissionAmount ? "Automatically calculated from the selected route." : "Enter a supported route to calculate commission."}</span></label>
      <label className="field full">Trip notes<textarea name="notes" rows={3} placeholder="Special instructions, luggage, waiting time, etc."/></label>
    </div>
    {error && <div className="formAlert errorAlert">{error}</div>}
    {success && <div className="formAlert successAlert">{success}</div>}
    <div className="formActions"><span>Required fields are marked by the form.</span><button type="submit" disabled={busy}>{busy ? "Saving booking…" : "Create booking"}</button></div>
  </form>;
}
