// CSV / JSON export and copying to the clipboard.
// The CSV columns are the data contract with the notebooks in Youtube/Data-Science/: if you change them, update the notebooks.

// New columns are appended at the end so positional readers of older exports keep working
const CSV_HEADERS = [
  "Index", "Title", "Video ID", "Channel", "Added To Playlist", "URL", "Video Published", "Release Date",
  "Release Date Source", "Duration (s)", "Duration", "Views", "Likes", "Comments", "Allowed Regions", "Blocked Regions",
  "Album"
];

// Text field for the CSV: quoted, with inner quotes doubled
function csvText(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function toCsvRow(i) {
  return [
    i.index,
    csvText(i.title),
    csvText(i.videoId),
    csvText(i.channelTitle),
    csvText(i.addedAt),
    csvText(`https://www.youtube.com/watch?v=${i.videoId}`),
    csvText(i.videoPublishedAt),
    csvText(i.releaseDate),
    csvText(i.releaseDateSource),
    i.durationSeconds ?? "",
    csvText(i.duration),
    i.views ?? "",
    i.likes ?? "",
    i.comments ?? "",
    // space-separated country codes, empty when the video has no such restriction
    csvText(i.allowedRegions.join(" ")),
    csvText(i.blockedRegions.join(" ")),
    csvText(i.album)
  ];
}

function downloadDataUrl(href, filename) {
  const link = document.createElement("a");
  link.setAttribute("href", href);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function exportToCSV(items, playlistId) {
  if (!items.length) return;
  const csvContent = [CSV_HEADERS.join(","), ...items.map(i => toCsvRow(i).join(","))].join("\n");
  downloadDataUrl("data:text/csv;charset=utf-8," + encodeURIComponent(csvContent), `playlist_${playlistId}.csv`);
}

function exportToJSON(items, playlistId) {
  if (!items.length) return;
  const dataUrl = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(items, null, 2));
  downloadDataUrl(dataUrl, `playlist_${playlistId}.json`);
}

function copyToClipboard(items) {
  if (!items.length) return;
  navigator.clipboard.writeText(JSON.stringify(items, null, 2))
    .then(() => alert("Copied JSON data to clipboard!"))
    .catch(err => alert("Failed to copy: " + err));
}
