// Zevu AI single entry module (v22): connector status sync.
// Existing feature code lives in index.html; this boot file is the one place
// that reflects Google connection state across sidebar/Settings/Connectors.
export function syncConnectorStatus() {
  let connected = false;
  try { connected = localStorage.getItem("zevu_google_connected_v1") === "true"; } catch (e) {}
  document.querySelectorAll("[data-google-status]").forEach((el) => {
    el.textContent = connected ? "Connected" : "Not connected";
  });
  return connected;
}
export function setGoogleConnected(v) {
  try { localStorage.setItem("zevu_google_connected_v1", v ? "true" : "false"); } catch (e) {}
  syncConnectorStatus();
}
window.ZevuBoot = { syncConnectorStatus, setGoogleConnected };
window.addEventListener("storage", (e) => {
  if (e.key === "zevu_google_connected_v1") syncConnectorStatus();
});
document.addEventListener("zevu:google-connected", () => setGoogleConnected(true));
syncConnectorStatus();
