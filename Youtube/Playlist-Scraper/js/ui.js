// Page elements and everything that changes what the page shows.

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

function releaseDateCell(item) {
  if (item.releaseDateSource === "phonogram") {
    return `${item.releaseDate.slice(0, 4)} <small title="Year from the ℗ line in the description">(℗)</small>`;
  }
  if (item.releaseDateSource === "upload") {
    return `${item.releaseDate} <small title="Video upload date, no release date in description">(upload)</small>`;
  }
  return item.releaseDate;
}

function renderTable(items) {
  tableBody.innerHTML = "";
  items.forEach(item => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.index}</td>
      <td>${item.thumbnail ? `<img src="${item.thumbnail}" class="thumb" alt="thumb">` : "-"}</td>
      <td><strong>${escapeHtml(item.title)}</strong>${item.album ? `<br><small>${escapeHtml(item.album)}</small>` : ""}</td>
      <td>${escapeHtml(item.channelTitle)}</td>
      <td>${item.addedAt}</td>
      <td>${releaseDateCell(item)}</td>
      <td>${item.duration || "-"}</td>
      <td class="num">${formatCount(item.views)}</td>
      <td><a href="https://www.youtube.com/watch?v=${item.videoId}" target="_blank" class="video-link">${item.videoId}</a></td>
    `;
    tableBody.appendChild(tr);
  });
}

function showResults(items) {
  renderTable(items);
  resultsCard.classList.remove("hidden");
  const totalSeconds = items.reduce((sum, i) => sum + (i.durationSeconds || 0), 0);
  itemCount.textContent = `${items.length} tracks fetched · ${formatDuration(totalSeconds)} total`;
}

// Search box: matches title, channel or video ID, case-insensitive
function filterItems(items, query) {
  const q = query.toLowerCase();
  return items.filter(i =>
    i.title.toLowerCase().includes(q) ||
    i.channelTitle.toLowerCase().includes(q) ||
    i.videoId.toLowerCase().includes(q)
  );
}
