"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function VehicleForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError(""); setSuccess("");
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/vehicles", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save vehicle.");
      form.reset();
      setSuccess(`Vehicle ${result.vehicle.registration} registered successfully and is now available for bookings.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save vehicle.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="bookingForm" onSubmit={submit}>
    <div className="formGrid">
      <label className="field">Vehicle registration number<input name="registration" required minLength={2} maxLength={40} placeholder="e.g. ABC 1234" /></label>
      <label className="field">Vehicle type / model<input name="type" required minLength={2} maxLength={100} placeholder="e.g. Toyota Hiace" /></label>
      <label className="field">Passenger capacity<input name="capacity" type="number" min="1" max="200" step="1" required defaultValue="1" /></label>
    </div>
    {error && <div className="formAlert errorAlert">{error}</div>}
    {success && <div className="formAlert successAlert">{success}</div>}
    <div className="formActions"><span>New vehicles are saved as active.</span><button type="submit" disabled={busy}>{busy ? "Saving vehicle…" : "Add vehicle"}</button></div>
  </form>;
}
