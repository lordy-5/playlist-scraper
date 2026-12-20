// Requests to the YouTube Data API v3 and turning its responses into playlist items.

const API_BASE = "https://www.googleapis.com/youtube/v3";

async function apiGet(url, errorMessage) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || errorMessage);
  }
  return data;
}

// One page of a playlist (at most 50 items, 1 quota unit). Returns the raw API response.
async function fetchPlaylistPage(playlistId, apiKey, maxResults, pageToken) {
  let url = `${API_BASE}/playlistItems?part=snippet,contentDetails&playlistId=${playlistId}&maxResults=${maxResults}&key=${apiKey}`;
  if (pageToken) {
    url += `&pageToken=${pageToken}`;
  }
  return apiGet(url, "Failed to fetch playlist data.");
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

  const url = `${API_BASE}/videos?part=contentDetails,statistics&id=${ids.join(",")}&maxResults=50&key=${apiKey}`;
  const data = await apiGet(url, "Failed to fetch video details.");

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

// One raw playlistItems entry -> the item shape used by the table and the exports.
// index is the item's 1-based position in the playlist.
function toPlaylistItem(item, index) {
  const videoPublishedAt = toDate(item.contentDetails?.videoPublishedAt);
  const description = item.snippet.description || "";
  const release = resolveReleaseDate(description, videoPublishedAt);
  return {
    index,
    title: item.snippet.title,
    videoId: item.contentDetails?.videoId || item.snippet.resourceId?.videoId,
    // missing for deleted and private videos. snippet.channelTitle is no fallback: it is the playlist owner, not the artist
    channelTitle: item.snippet.videoOwnerChannelTitle || "Unknown",
    // snippet.publishedAt on a playlist item is when it was added to the playlist
    addedAt: toDate(item.snippet.publishedAt),
    videoPublishedAt,
    releaseDate: release.date,
    releaseDateSource: release.source,
    album: extractAlbum(description),
    thumbnail: item.snippet.thumbnails?.default?.url || "",
    // only included in the JSON export, useful for checking dates by hand
    description
  };
}

function addVideoDetails(items, details) {
  for (const item of items) {
    const d = details[item.videoId] || {};
    item.durationSeconds = d.durationSeconds ?? null;
    item.duration = formatDuration(item.durationSeconds);
    item.views = d.views ?? null;
    item.likes = d.likes ?? null;
    item.comments = d.comments ?? null;
    item.allowedRegions = d.allowedRegions || [];
    item.blockedRegions = d.blockedRegions || [];
  }
}
