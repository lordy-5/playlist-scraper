// Small conversion and formatting helpers. No DOM access, no API calls.

// Playlist URL or raw ID -> playlist ID: "https://www.youtube.com/playlist?list=PL123" -> "PL123"
function extractPlaylistId(input) {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/[?&]list=([^#&?]+)/);
  return urlMatch ? urlMatch[1] : trimmed;
}

// "2026-11-20T10:00:00Z" -> "2026-11-20"
function toDate(isoString) {
  return isoString ? isoString.split("T")[0] : "";
}

// ISO 8601 duration from the API -> seconds: "PT4M13S" -> 253, "PT1H2M" -> 3720, "P1DT2S" -> 86402
function parseIsoDuration(iso) {
  const match = (iso || "").match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return null;
  const [, d = 0, h = 0, m = 0, s = 0] = match.map(v => (v === undefined ? 0 : Number(v)));
  return d * 86400 + h * 3600 + m * 60 + s;
}

// 253 -> "4:13", 3720 -> "1:02:00"
function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined) return "";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = String(totalSeconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function toCount(value) {
  return value === undefined ? null : Number(value);
}

// 1234567 -> "1,234,567", null -> "-"
function formatCount(count) {
  return count === null || count === undefined ? "-" : count.toLocaleString("en-US");
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
