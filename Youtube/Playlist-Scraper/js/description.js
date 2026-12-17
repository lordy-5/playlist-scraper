// Release date and album, read from the description of auto-generated "- Topic" videos.
// YouTube has no fields for either; see "How the release date is determined" in the README.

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

// Third block of a Topic description: "Provided to YouTube by ...", "<song> · <artists>", "<album>".
// Empty for other videos. A single is listed as an album named like the song, so is a title track.
function extractAlbum(description) {
  const blocks = (description || "").replace(/\r\n/g, "\n").split(/\n\s*\n/).map(b => b.trim());
  if (blocks.length < 3 || !blocks[0].startsWith("Provided to YouTube by")) return "";

  const album = blocks[2];
  if (album.includes("\n") || album.startsWith("℗") || /^Released on:/i.test(album)) return "";
  return album;
}
