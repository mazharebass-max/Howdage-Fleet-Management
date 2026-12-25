"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DriverForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setBusy(true); setError(""); setSuccess("");
    const payload = Object.fromEntries(new FormData(formEl).entries());
    try {
      const response = await fetch("/api/drivers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save driver.");
      formEl.reset();
      setSuccess(`Driver ${data.driver.name} added successfully and is now available for bookings.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save driver.");
    } finally { setBusy(false); }
  }

  return <form className="bookingForm" onSubmit={submit}>
    <div className="formGrid">
      <label className="field">Driver full name<input name="name" required minLength={2} maxLength={160} placeholder="Enter driver name"/></label>
      <label className="field">Mobile number<input name="phone" maxLength={40} placeholder="+966 5X XXX XXXX"/></label>
      <label className="field full">Driving licence number<input name="licenseNo" maxLength={80} placeholder="Enter licence number (optional)"/></label>
    </div>
    {error && <div className="formAlert errorAlert">{error}</div>}
    {success && <div className="formAlert successAlert">{success}</div>}
    <div className="formActions"><span>New drivers are active and available in booking forms.</span><button type="submit" disabled={busy}>{busy ? "Saving driver…" : "Add driver"}</button></div>
  </form>;
}