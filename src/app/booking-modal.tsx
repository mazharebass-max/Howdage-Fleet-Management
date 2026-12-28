"use client";
import { useEffect, useState } from "react";
import BookingForm from "./bookings/booking-form";

type Customer = { id: string; name: string };
type Vehicle = { id: string; registration: string; type: string; capacity: number };
type Driver = { id: string; name: string };

export default function BookingModal({ customers, vehicles, drivers }: { customers: Customer[]; vehicles: Vehicle[]; drivers: Driver[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);
  return <>
    <button type="button" className="primaryBtn modalLaunch" onClick={() => setOpen(true)}>＋ New booking</button>
    {open && <div className="modalBackdrop" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section className="bookingModal" role="dialog" aria-modal="true" aria-labelledby="booking-modal-title">
        <header className="bookingModalHead">
          <div><div className="eyebrow">TRIP MANAGEMENT</div><h2 id="booking-modal-title">Create a new booking</h2><p>Enter the trip details and assign resources.</p></div>
          <button type="button" className="modalClose" aria-label="Close booking form" onClick={() => setOpen(false)}>×</button>
        </header>
        {customers.length ? <BookingForm customers={customers} vehicles={vehicles} drivers={drivers}/> : <div className="formAlert errorAlert">There are no active customers yet. Add a customer before creating a booking.</div>}
      </section>
    </div>}
  </>;
}
