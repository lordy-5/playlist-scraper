// YouTube Playlist Exporter Logic

let state = {
  items: [],
  apiKey: "",
  playlistId: ""
};

// DOM Elements
const apiKeyInput = document.getElementById("apiKey");
const playlistInput = document.getElementById("playlistInput");
const maxResultsSelect = document.getElementById("maxResults");
const saveKeyCheckbox = document.getElementById("saveKey");
const fetchBtn = document.getElementById("fetchBtn");
const statusMessage = document.getElementById("statusMessage");
const resultsCard = document.getElementById("resultsCard");
const itemCount = document.getElementById("itemCount");
const tableBody = document.getElementById("tableBody");
const searchInput = document.getElementById("searchInput");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const copyJsonBtn = document.getElementById("copyJsonBtn");

// Initialize state from LocalStorage
document.addEventListener("DOMContentLoaded", () => {
  const savedKey = localStorage.getItem("yt_api_key");
  if (savedKey) {
    apiKeyInput.value = savedKey;
  }
});

// Extract Playlist ID from URL or raw string
function extractPlaylistId(input) {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/[?&]list=([^#&?]+)/);
  return urlMatch ? urlMatch[1] : trimmed;
}

// "2026-11-20T10:00:00Z" -> "2026-11-20"
function toDate(isoString) {
  return isoString ? isoString.split("T")[0] : "";
}

// Auto-generated "- Topic" videos include a line like "Released on: 2017-10-20" in their description
function extractReleaseDate(description) {
  const match = (description || "").match(/Released on:\s*(\d{4}-\d{2}-\d{2})/i);
  return match ? match[1] : "";
}

// "℗ 1994 Roadrunner Records" -> "1994". The ℗ year is when the recording was first published,
// so it is earlier than "Released on" for remasters, reissues and compilations.
function extractPhonogramYear(description) {
  const match = (description || "").match(/℗\s*(\d{4})/);
  return match ? match[1] : "";
}

// Picks the best release date and says where it came from:
// "description" = "Released on" date, "phonogram" = ℗ year (stored as YYYY-01-01), "upload" = video upload date
function resolveReleaseDate(description, videoPublishedAt) {
  const releasedOn = extractReleaseDate(description);
  const phonogramYear = extractPhonogramYear(description);

  if (phonogramYear && (!releasedOn || phonogramYear < releasedOn.slice(0, 4))) {
    return { date: `${phonogramYear}-01-01`, source: "phonogram" };
  }
  if (releasedOn) return { date: releasedOn, source: "description" };
  if (videoPublishedAt) return { date: videoPublishedAt, source: "upload" };
  return { date: "", source: "" };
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

// The API sends counts as strings and leaves them out when hidden (likes) or disabled (comments)
function toCount(value) {
  return value === undefined ? null : Number(value);
}

// playlistItems has no duration or statistics, so look them up with videos.list
// (up to 50 IDs per request, 1 quota unit no matter how many parts are requested).
// Returns { videoId: { durationSeconds, views, likes, comments, allowedRegions, blockedRegions } }.
// Deleted or private videos are missing from the result.
// regionRestriction is only present for restricted videos: "allowed" lists the only countries where the video plays,
// "blocked" the countries where it doesn't (ISO 3166-1 alpha-2 codes). Labels sometimes deliver an album separately
// per region, and each delivery gets its own Topic video with its own (much smaller) view count.
async function fetchVideoDetails(videoIds, apiKey) {
  const ids = videoIds.filter(Boolean);
  if (!ids.length) return {};

  const url = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics&id=${ids.join(",")}&maxResults=50&key=${apiKey}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "Failed to fetch video details.");
  }

  const details = {};
  for (const video of data.items || []) {
    details[video.id] = {
      durationSeconds: parseIsoDuration(video.contentDetails?.duration),
      views: toCount(video.statistics?.viewCount),
      likes: toCount(video.statistics?.likeCount),
      comments: toCount(video.statistics?.commentCount),
      allowedRegions: video.contentDetails?.regionRestriction?.allowed || [],
      blockedRegions: video.contentDetails?.regionRestriction?.blocked || []
    };
  }
  return details;
}

// 1234567 -> "1,234,567", null -> "-"
function formatCount(count) {
  return count === null || count === undefined ? "-" : count.toLocaleString("en-US");
}

// Fetch Items using YouTube Data API v3
async function fetchPlaylistData() {
  const apiKey = apiKeyInput.value.trim();
  const rawInput = playlistInput.value.trim();
  const maxLimit = maxResultsSelect.value === "all" ? Infinity : parseInt(maxResultsSelect.value, 10);

  if (!apiKey) {
    showStatus("Please enter a valid YouTube Data API Key.", "error");
    return;
  }
  if (!rawInput) {
    showStatus("Please enter a playlist URL or Playlist ID.", "error");
    return;
  }

  const playlistId = extractPlaylistId(rawInput);

  if (saveKeyCheckbox.checked) {
    localStorage.setItem("yt_api_key", apiKey);
  } else {
    localStorage.removeItem("yt_api_key");
  }

  // Reset UI
  state.items = [];
  state.apiKey = apiKey;
  state.playlistId = playlistId;
  hideStatus();
  setLoading(true);

  let pageToken = "";
  let fetchedCount = 0;

  try {
    do {
      const fetchSize = Math.min(50, maxLimit - fetchedCount);
      if (fetchSize <= 0) break;

      let url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${playlistId}&maxResults=${fetchSize}&key=${apiKey}`;
      if (pageToken) {
        url += `&pageToken=${pageToken}`;
      }

      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to fetch playlist data.");
      }

      if (!data.items || data.items.length === 0) {
        if (state.items.length === 0) {
          throw new Error("No items found in this playlist or the playlist is private.");
        }
        break;
      }

      const processedItems = data.items.map((item, idx) => {
        const videoPublishedAt = toDate(item.contentDetails?.videoPublishedAt);
        const description = item.snippet.description || "";
        const release = resolveReleaseDate(description, videoPublishedAt);
        return {
          index: state.items.length + idx + 1,
          title: item.snippet.title,
          videoId: item.contentDetails?.videoId || item.snippet.resourceId?.videoId,
          channelTitle: item.snippet.videoOwnerChannelTitle || item.snippet.channelTitle || "Unknown",
          // snippet.publishedAt on a playlist item is when it was added to the playlist
          addedAt: toDate(item.snippet.publishedAt),
          videoPublishedAt,
          releaseDate: release.date,
          releaseDateSource: release.source,
          thumbnail: item.snippet.thumbnails?.default?.url || "",
          // only included in the JSON export, useful for checking dates by hand
          description
        };
      });

      const details = await fetchVideoDetails(processedItems.map(i => i.videoId), apiKey);
      for (const item of processedItems) {
        const d = details[item.videoId] || {};
        item.durationSeconds = d.durationSeconds ?? null;
        item.duration = formatDuration(item.durationSeconds);
        item.views = d.views ?? null;
        item.likes = d.likes ?? null;
        item.comments = d.comments ?? null;
        item.allowedRegions = d.allowedRegions || [];
        item.blockedRegions = d.blockedRegions || [];
      }

      state.items.push(...processedItems);
      fetchedCount += data.items.length;
      pageToken = data.nextPageToken || "";

    } while (pageToken && fetchedCount < maxLimit);

    renderTable(state.items);
    resultsCard.classList.remove("hidden");
    const totalSeconds = state.items.reduce((sum, i) => sum + (i.durationSeconds || 0), 0);
    itemCount.textContent = `${state.items.length} tracks fetched · ${formatDuration(totalSeconds)} total`;
    showStatus(`Successfully loaded ${state.items.length} items!`, "info");

  } catch (err) {
    showStatus(`Error: ${err.message}`, "error");
  } finally {
    setLoading(false);
  }
}

// Render Table Rows
function renderTable(items) {
  tableBody.innerHTML = "";
  items.forEach(item => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.index}</td>
      <td>${item.thumbnail ? `<img src="${item.thumbnail}" class="thumb" alt="thumb">` : "-"}</td>
      <td><strong>${escapeHtml(item.title)}</strong></td>
      <td>${escapeHtml(item.channelTitle)}</td>
      <td>${item.addedAt}</td>
      <td>${item.releaseDateSource === "phonogram"
        ? `${item.releaseDate.slice(0, 4)} <small title="Year from the ℗ line in the description">(℗)</small>`
        : item.releaseDate}${item.releaseDateSource === "upload" ? ' <small title="Video upload date, no release date in description">(upload)</small>' : ""}</td>
      <td>${item.duration || "-"}</td>
      <td class="num">${formatCount(item.views)}</td>
      <td><a href="https://www.youtube.com/watch?v=${item.videoId}" target="_blank" class="video-link">${item.videoId}</a></td>
    `;
    tableBody.appendChild(tr);
  });
}

// Filter Function
searchInput.addEventListener("input", (e) => {
  const query = e.target.value.toLowerCase();
  const filtered = state.items.filter(i => 
    i.title.toLowerCase().includes(query) || 
    i.channelTitle.toLowerCase().includes(query) ||
    i.videoId.toLowerCase().includes(query)
  );
  renderTable(filtered);
});

// CSV Export
function exportToCSV() {
  if (!state.items.length) return;

  // New columns are appended at the end so positional readers of older exports keep working
  const headers = ["Index", "Title", "Video ID", "Channel", "Added To Playlist", "URL", "Video Published", "Release Date", "Release Date Source", "Duration (s)", "Duration", "Views", "Likes", "Comments", "Allowed Regions", "Blocked Regions"];
  const rows = state.items.map(i => [
    i.index,
    `"${i.title.replace(/"/g, '""')}"`,
    `"${i.videoId}"`,
    `"${i.channelTitle.replace(/"/g, '""')}"`,
    `"${i.addedAt}"`,
    `"https://www.youtube.com/watch?v=${i.videoId}"`,
    `"${i.videoPublishedAt}"`,
    `"${i.releaseDate}"`,
    `"${i.releaseDateSource}"`,
    i.durationSeconds ?? "",
    `"${i.duration}"`,
    i.views ?? "",
    i.likes ?? "",
    i.comments ?? "",
    // space-separated country codes, empty when the video has no such restriction
    `"${i.allowedRegions.join(" ")}"`,
    `"${i.blockedRegions.join(" ")}"`
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `playlist_${state.playlistId}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// JSON Export
function exportToJSON() {
  if (!state.items.length) return;
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.items, null, 2));
  const link = document.createElement("a");
  link.setAttribute("href", dataStr);
  link.setAttribute("download", `playlist_${state.playlistId}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Copy JSON
function copyToClipboard() {
  if (!state.items.length) return;
  navigator.clipboard.writeText(JSON.stringify(state.items, null, 2))
    .then(() => alert("Copied JSON data to clipboard!"))
    .catch(err => alert("Failed to copy: " + err));
}

// UI Helpers
function showStatus(msg, type) {
  statusMessage.textContent = msg;
  statusMessage.className = `alert alert-${type}`;
  statusMessage.classList.remove("hidden");
}

function hideStatus() {
  statusMessage.classList.add("hidden");
}

function setLoading(isLoading) {
  const btnText = fetchBtn.querySelector(".btn-text");
  const spinner = fetchBtn.querySelector(".spinner");

  if (isLoading) {
    fetchBtn.disabled = true;
    btnText.textContent = "Fetching Playlist...";
    spinner.classList.remove("hidden");
  } else {
    fetchBtn.disabled = false;
    btnText.textContent = "Fetch Playlist Data";
    spinner.classList.add("hidden");
  }
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Event Listeners
fetchBtn.addEventListener("click", fetchPlaylistData);
exportCsvBtn.addEventListener("click", exportToCSV);
exportJsonBtn.addEventListener("click", exportToJSON);
copyJsonBtn.addEventListener("click", copyToClipboard);