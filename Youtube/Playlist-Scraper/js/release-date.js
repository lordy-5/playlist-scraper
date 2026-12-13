// Release date detection from the description of auto-generated "- Topic" videos.
// YouTube has no release date field; see "How the release date is determined" in the README.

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
