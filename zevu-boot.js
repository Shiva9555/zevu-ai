// Zevu AI single entry module (v29): connector status sync.
// Loaded once from index.html; guard prevents duplicate listeners.
export function syncConnectorStatus() {
  let connected = false;
  try { connected = localStorage.getItem("zevu_google_connected_v1") === "true"; } catch (e) {}
  document.querySelectorAll("[data-google-status]").forEach((el) => {
    el.textContent = connected ? "Connected" : "Not connected";
  });
  return connected;
}
export function refreshGoogleStatusUI() { return syncConnectorStatus(); }
export function setGoogleConnected(v) {
  try { localStorage.setItem("zevu_google_connected_v1", v ? "true" : "false"); } catch (e) {}
  syncConnectorStatus();
}
if (!window.__zevuBootLoaded) {
  window.__zevuBootLoaded = true;
  window.ZevuBoot = { syncConnectorStatus, refreshGoogleStatusUI, setGoogleConnected };
  window.refreshGoogleStatusUI = refreshGoogleStatusUI;
  window.addEventListener("storage", (e) => {
    if (e.key === "zevu_google_connected_v1") syncConnectorStatus();
  });
  document.addEventListener("zevu:google-connected", () => setGoogleConnected(true));
  window.addEventListener("focus", syncConnectorStatus);
  window.addEventListener("pageshow", syncConnectorStatus);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncConnectorStatus(); });
  syncConnectorStatus();
}
