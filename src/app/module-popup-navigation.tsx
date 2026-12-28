"use client";

import { useEffect, useState } from "react";

export default function ModulePopupNavigation() {
  const [moduleUrl, setModuleUrl] = useState<string | null>(null);

  useEffect(() => {
    // Module pages loaded inside the popup navigate normally inside that popup.
    if (window.self !== window.top) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download") || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith("/api/") || url.pathname === "/login" || url.pathname === "/setup" || url.pathname === "/reports") return;
      if (url.hash && url.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setModuleUrl(url.pathname + url.search + url.hash);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModuleUrl(null);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!moduleUrl) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Howdage module" style={{ position: "fixed", inset: 0, zIndex: 99999, background: "rgba(15, 30, 48, .48)", display: "flex", alignItems: "center", justifyContent: "center", padding: "2.5vh 2vw" }}>
      <section style={{ width: "96vw", height: "95vh", background: "#f4f7fb", border: "1px solid #d8e2ec", borderRadius: 12, overflow: "hidden", boxShadow: "0 18px 60px rgba(10, 30, 50, .28)", display: "flex", flexDirection: "column" }}>
        <header style={{ height: 52, flex: "0 0 52px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px", background: "#fff", borderBottom: "1px solid #e2e9f0", fontFamily: "Calibri, Segoe UI, Arial, sans-serif", color: "#24384d" }}>
          <strong>Howdage · Module workspace</strong>
          <button type="button" onClick={() => setModuleUrl(null)} aria-label="Close module" style={{ border: "1px solid #d8e2ec", background: "#f5f8fb", borderRadius: 7, padding: "7px 13px", color: "#29435e", cursor: "pointer", font: "600 14px Calibri, Segoe UI, Arial, sans-serif" }}>✕ Close</button>
        </header>
        <iframe key={moduleUrl} title="Howdage module" src={moduleUrl} style={{ width: "100%", height: "100%", border: 0, background: "#f4f7fb" }} />
      </section>
    </div>
  );
}
