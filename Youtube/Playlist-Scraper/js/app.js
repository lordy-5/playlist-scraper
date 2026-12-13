// Entry point: app state, the fetch flow and the button/input wiring. Loaded last (see index.html).

const API_KEY_STORAGE = "yt_api_key";

const state = {
  items: [],
  playlistId: ""
};

// Fill in a remembered API key
document.addEventListener("DOMContentLoaded", () => {
  const savedKey = localStorage.getItem(API_KEY_STORAGE);
  if (savedKey) {
    apiKeyInput.value = savedKey;
  }
});

function rememberApiKey(apiKey) {
  if (saveKeyCheckbox.checked) {
    localStorage.setItem(API_KEY_STORAGE, apiKey);
  } else {
    localStorage.removeItem(API_KEY_STORAGE);
  }
}

// Pages through the playlist 50 items at a time, adding durations, statistics and regions per page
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
  rememberApiKey(apiKey);

  state.items = [];
  state.playlistId = playlistId;
  hideStatus();
  setLoading(true);

  let pageToken = "";
  let fetchedCount = 0;

  try {
    do {
      const fetchSize = Math.min(50, maxLimit - fetchedCount);
      if (fetchSize <= 0) break;

      const data = await fetchPlaylistPage(playlistId, apiKey, fetchSize, pageToken);

      if (!data.items || data.items.length === 0) {
        if (state.items.length === 0) {
          throw new Error("No items found in this playlist or the playlist is private.");
        }
        break;
      }

      const pageItems = data.items.map((item, idx) => toPlaylistItem(item, state.items.length + idx + 1));
      addVideoDetails(pageItems, await fetchVideoDetails(pageItems.map(i => i.videoId), apiKey));

      state.items.push(...pageItems);
      fetchedCount += data.items.length;
      pageToken = data.nextPageToken || "";
    } while (pageToken && fetchedCount < maxLimit);

    showResults(state.items);
    showStatus(`Successfully loaded ${state.items.length} items!`, "info");
  } catch (err) {
    showStatus(`Error: ${err.message}`, "error");
  } finally {
    setLoading(false);
  }
}

fetchBtn.addEventListener("click", fetchPlaylistData);
searchInput.addEventListener("input", e => renderTable(filterItems(state.items, e.target.value)));
exportCsvBtn.addEventListener("click", () => exportToCSV(state.items, state.playlistId));
exportJsonBtn.addEventListener("click", () => exportToJSON(state.items, state.playlistId));
copyJsonBtn.addEventListener("click", () => copyToClipboard(state.items));
