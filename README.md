# Playlist-Scraper

Export a YouTube playlist to CSV/JSON, then analyze it with Jupyter notebooks: top artists, first letters of song titles, genres (via MusicBrainz), release dates, song lengths, popularity (views and likes), albums, how the playlist grew, which countries the artists come from, how the genres change over time and differ by country, popularity and song length, and what changed since an older export.

The project has two parts that are connected only by the exported CSV file:

| Part | Folder | What it does |
|---|---|---|
| Scraper | `Youtube/Playlist-Scraper/` | Static web page that fetches a playlist through the YouTube Data API v3 and exports it |
| Analysis | `Youtube/Data-Science/` | Eleven pandas/matplotlib notebooks that read the export |

### Note: view counts are often far too low

The view counts in the export are the views of **the exact video in your playlist**. For music this is often only part of a song's real popularity.

YouTube creates a separate auto-generated `- Topic` video (an "Art Track") for every song **per release and per delivery**, and each one counts its own views. Several copies of the same song exist when:

- the song is on several releases: single, album, deluxe edition, compilation or remaster;
- a label or distributor uploads its whole catalogue again, for example after a label sale or a new distribution deal, while the old copies stay online, sometimes only in some countries;
- a label delivers separately per region, for example one copy only for Germany, Austria and Switzerland and another for the rest of the world.

YouTube Music combines all copies of a song into one "plays" count. When you add a song to a playlist, though, it saves **one** copy, usually the newest one available in your country. So a song can show 6M plays in YouTube Music while the video in your playlist has 100K views. In one tested playlist, about 70 of 630 songs were affected.

The YouTube Data API has no way to connect these copies or to read YouTube Music's play count. The popularity notebook (`06_popularity.ipynb`) therefore:

- leaves out songs whose video can't be played in the US, the UK or Germany (**regional copies**), unless you enter a play count for them;
- lists **suspected small copies** to check by hand;
- uses play counts that you copy from YouTube Music into `csv/view_overrides.json`.

See [Popularity](#popularity-06_popularityipynb) for details. The genre trends notebook (`10_genre_trends.ipynb`) treats views the same way, but doesn't list the affected songs. The changes notebook (`11_changes.ipynb`) compares the plain video views of two exports. The other notebooks don't use view counts.

## 1. Scraper

### Requirements

- A **YouTube Data API v3 key**. Create one in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and enable the "YouTube Data API v3" for the project. Under the key's **API restrictions**, limit it to "YouTube Data API v3", so it can't be used for other Google services.
- A web browser. There is nothing to install or build.

### Usage

1. Open `Youtube/Playlist-Scraper/index.html` in a browser. Alternatively, serve the folder:
   ```bash
   cd Youtube/Playlist-Scraper
   python -m http.server
   ```
   and open <http://localhost:8000>.
2. Paste your API key. If "Remember API Key" is checked, the key is stored in your browser's `localStorage` and nowhere else.
3. Paste a playlist URL (`https://www.youtube.com/playlist?list=...`) or just the playlist ID. The playlist must be public or unlisted.
4. Choose how many items to fetch (50, 200, 500 or all; default 200) and click **Fetch Playlist Data**.
5. Filter the results table by title, channel or video ID, then use **Export CSV**, **Export JSON** or **Copy JSON**.

The API returns 50 items per request. For each page of 50, the scraper makes a second request to the `videos` endpoint to get the song lengths and view, like and comment counts, so a 500-song playlist uses 20 requests from your daily quota of 10,000.

The badge above the results shows the number of tracks and the total playlist length. The table also shows each video's view count, and the album under the song title.

If you change a file in `js/`, hard-reload the page (Ctrl+Shift+R). Otherwise the browser may keep running the old version.

### CSV columns

| Column | Meaning |
|---|---|
| `Index` | Position in the playlist |
| `Title` | Video title |
| `Video ID` | YouTube video ID |
| `Channel` | Channel of the video. Auto-generated music videos use `<Artist> - Topic`. `Unknown` for deleted or private videos |
| `Added To Playlist` | Date the song was added to the playlist |
| `URL` | Link to the video |
| `Video Published` | Date the video was uploaded |
| `Release Date` | Best release date found (see below) |
| `Release Date Source` | Where `Release Date` came from: `phonogram`, `description` or `upload` |
| `Duration (s)` | Video length in seconds. Empty for deleted or private videos |
| `Duration` | Video length as `m:ss` or `h:mm:ss` |
| `Views` | View count at the time of the export. Empty for deleted or private videos |
| `Likes` | Like count. Empty if the uploader hides it |
| `Comments` | Comment count. Empty if comments are turned off |
| `Allowed Regions` | Country codes (e.g. `AT CH DE`) if the video plays **only** in these countries, otherwise empty |
| `Blocked Regions` | Country codes if the video plays everywhere **except** in these countries, otherwise empty |
| `Album` | Album the song is from, read from the description of auto-generated `- Topic` videos. Empty for other videos. A single is listed as an album named like the song |

The JSON export contains the same data except the video link, with camelCase field names (`videoId`, `addedAt`, `durationSeconds`, `views`, `album`, …), plus the thumbnail URL and each video's full `description`. The description is useful for checking a date by hand.

For auto-generated `- Topic` videos, the video length is the track length. Official music videos and fan uploads can include intros or outros, so their length may be a bit longer than the song.

The view, like and comment counts are often too low for music, see [the note on view counts](#note-view-counts-are-often-far-too-low). The region columns show which videos are regional copies.

### How the release date is determined

YouTube has no "release date" field. The scraper takes it from the video description of auto-generated `- Topic` videos, which looks like this:

```
Provided to YouTube by Example Records
...
℗ 2017 Example Records
Released on: 2017-10-20
```

The rules, in order:

1. **`phonogram`**: the year from the `℗` line. It is used when it is earlier than the "Released on" year, or when there is no "Released on" line. The `℗` year is when the recording was first published, so it catches remasters, reissues and compilations. Only the year is known, so the date is stored as `YYYY-01-01` and the table shows it as e.g. `1994 (℗)`.
2. **`description`**: the "Released on" date. This is the date of that specific release.
3. **`upload`**: the video upload date, as a last resort. The table marks these with "(upload)".

**Known limitation:** if a song is only available on YouTube from a reissue whose `℗` year is also the reissue year, the reissue date is shown. For example, songs from Trivium's *Ember to Inferno* (2003) show 2016 because YouTube may use the 2016 *Ab Initio* reissue, depending on the playlist.

## 2. Analysis notebooks

### Requirements

Python 3.11 or newer (pandas 3 requires it) with `pandas`, `numpy`, `matplotlib` and `requests`, plus a way to run notebooks. From the repo's main folder:

```bash
pip install -r requirements.txt
```

This also installs `ipykernel`, which is enough to run the notebooks in VS Code. To use Jupyter in the browser instead, also run `pip install jupyter`.

### Usage

1. Save the CSV export as `Youtube/Data-Science/csv/playlist.csv`.
2. Open the notebooks with `Youtube/Data-Science/` as the working directory, because all paths are relative (`csv/...`).
3. Run any notebook. Each one loads `csv/playlist.csv` itself, so they can be run in any order, except 10: it uses the genre buckets written by 03 and the countries found by 09, so run those first. Deleted and private videos are left out, because YouTube no longer gives their title or artist (11 lists them).

The notebooks:

- [01 Artist counts](#artist-counts-01_artist_countsipynb)
- [02 First letters](#first-letters-02_first_lettersipynb)
- [03 Genres](#genres-03_genresipynb)
- [04 Release dates](#release-dates-04_release_datesipynb)
- [05 Song lengths](#song-lengths-05_song_lengthsipynb)
- [06 Popularity](#popularity-06_popularityipynb)
- [07 Albums](#albums-07_albumsipynb)
- [08 Added to playlist](#added-to-playlist-08_added_to_playlistipynb)
- [09 Countries](#countries-09_countriesipynb)
- [10 Genre trends](#genre-trends-10_genre_trendsipynb)
- [11 Changes and health check](#changes-and-health-check-11_changesipynb)

Notebooks 01–03, 09 and 11 also work with CSVs exported by older versions of the scraper. So do 08 and 10, but they skip the sections whose columns are missing (08: discovery lag and music age, 10: release decades, popularity and song length). Without view counts and regions, 11 skips the view growth and can't find songs that no longer play anywhere. Notebooks 04–07 need the newer columns (release dates, durations, view counts, regions and albums), so they ask you to re-export if those are missing.

### MusicBrainz

[Genres](#genres-03_genresipynb) (03), [Albums](#albums-07_albumsipynb) (07) and [Countries](#countries-09_countriesipynb) (09) look up data on [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API), a free music database: 03 gets each artist's genres, 07 finds out whether a release is an album, an EP or a single, and 09 gets each artist's country. The other notebooks don't need it.

- **Contact:** MusicBrainz asks API clients for contact information (an email address or a website). Set yours once for all three notebooks:
  ```bash
  cd Youtube/Data-Science
  cp .env.example .env
  ```
  Then put your contact in `.env` as `MUSICBRAINZ_CONTACT=...`. The `.env` file is ignored by git, so your contact is sent to MusicBrainz but never ends up in the repo. The `MUSICBRAINZ_CONTACT` environment variable works too and takes priority over `.env`.
- **Without a contact:** the notebooks still use the results that are already cached. 03 stops with an error when it needs to look up new artists; 07 works out the type of new releases without MusicBrainz; 09 leaves new artists without a country.
- **Speed:** requests are spaced about 1 second apart to respect the rate limit, so the first run takes a few minutes, longer when MusicBrainz is busy. The lookup can be stopped at any time; the next run continues where it stopped.
- **Failed lookups:** when MusicBrainz is busy or can't be reached, each request is retried for up to 2 minutes. If it still fails, the lookup is skipped and tried again on the next run. 09 stops after 3 failed artists in a row, because MusicBrainz is then most likely down or overloaded.
- **Cache:** results are saved in `csv/musicbrainz_artist_genres.json` (03), `csv/musicbrainz_release_types.json` (07) and `csv/musicbrainz_artist_countries.json` (09), so later runs only look up what's new. Artists and releases that MusicBrainz doesn't have are saved too. Delete an entry from the file to look it up again.
- **Manual fixes:** `csv/genre_overrides.json` (03), `csv/release_overrides.json` (07) and `csv/country_overrides.json` (09) correct wrong or missing results. They are applied on top of the cache, so the fixes survive a fresh lookup. The sections of the three notebooks explain the entries.

### Artist counts (`01_artist_counts.ipynb`)

Counts the songs per artist and charts the top 10. Writes `csv/artist_counts.csv`.

### First letters (`02_first_letters.ipynb`)

Counts the first letters of the song titles and charts the top 10. Writes `csv/song_first_letter_counts.csv`.

### Genres (`03_genres.ipynb`)

- **Lookup:** each artist's genres and tags come from [MusicBrainz](#musicbrainz). Before the lookup, `- Topic`, `Official` and `feat./ft.` suffixes are removed from the artist name. The search results are compared by name, and the closest spelling wins, because the first result is often a different artist: "AVOID" finds "avoid!avoid" first. If several artists share exactly the same name, the notebook can still pick the wrong one; correct it with `set` (see below). Artists that aren't on MusicBrainz are listed.
- **Manual fixes:** keys in `csv/genre_overrides.json` are lowercased artist names without `- Topic`. Each entry can have:
  - `set`: replaces the artist's genres completely. Use it when MusicBrainz matched the wrong artist or has no genres. Artists with `set` are never looked up.
  - `add` / `remove`: adds or drops single genres, for example `{"remove": ["deathgrind"]}`.
- **Genre buckets:** `GENRE_FILTERS` maps each bucket (e.g. "metalcore", "post-hardcore", "doom & sludge") to a set of MusicBrainz genres. There are 37 buckets covering rock and metal in detail. Genres outside rock and metal are grouped into a few broad buckets, with the rest in "other".
  - A term matches every genre that contains it, so "death metal" also matches "melodic death metal".
  - A term starting with `=` only matches that exact genre: `"=hardcore"` matches "hardcore" but not "post-hardcore". Use this for short terms that are part of other genre names.
  - If you rename or remove a bucket, its old CSV in `csv/genre_buckets/` is deleted on the next run.
  - Songs can be in several buckets. Within a bucket, each song appears only once.
  - `get_bucket_songs()` and `filter_by_genre_groups()` filter by one or more buckets.
- **Output:** one CSV per bucket in `csv/genre_buckets/`.
- **Which buckets are charted:** set `EXAMPLE_BUCKET`, `COMBINED_BUCKETS`, `PLOT_BUCKETS` and `PLOT_TERMS` in their cells.
  - Empty buckets are left out of the charts instead of causing an error, so the notebook works for playlists of any genre.
  - Bucket names that don't exist in `GENRE_FILTERS` are skipped with a warning.

### Release dates (`04_release_dates.ipynb`)

Charts the songs per release year and decade, and the top artists of a date range (`RANGE_START` and `RANGE_END`).

`filter_by_date()` filters songs by a date range:

```python
filter_by_date(df, start="2010", end="2019")                          # released in the 2010s
filter_by_date(df, end="1999", exclude_upload_dates=True)             # before 2000, reliable dates only
filter_by_date(df, start="2026-10-01", column="Added To Playlist")    # added since October 2026
```

`start` and `end` are inclusive and can be a year, a month (`"2019-06"`, `"06.2019"`, `"June 2019"`) or a day (`"2019-06-01"`, `"01.06.2019"`). A year or month as `end` counts completely. Don't use slashes: `"05/09/2015"` is read the American way, as May 9.

### Song lengths (`05_song_lengths.ipynb`)

- **Summary:** total playlist length, average and median song length, and the 5 shortest and longest songs.
- **Length brackets:** set by `BRACKET_EDGES` (in minutes) and `BRACKET_LABELS`. The default brackets are < 3, 3–4, 4–5, 5–6, 6–8 and > 8 minutes. Each bracket includes its upper edge, so a song of exactly 3:00 counts as "< 3 min". Writes `csv/song_length_brackets.csv`.
- **Average per artist:** only artists with at least `MIN_SONGS` songs (default 5) are ranked, so one long song doesn't decide the ranking.
- **Length per decade:** uses the median, so a few very long songs don't skew a decade.

### Popularity (`06_popularity.ipynb`)

- **Regional copies:** a song whose video can't be played in all of `REFERENCE_COUNTRIES` (default `US`, `GB`, `DE`) counts as a regional copy. Its view count covers only that copy, so it is left out of all charts and the score, and listed at the end of the notebook. Songs released worldwide are always available in these countries, even the many that YouTube limits to the ~120 countries where YouTube Music exists.
  - Missing only the US is enough: a Lamb Of God song with 241 countries but not the US had 6.1M views on that copy and 48M plays in YouTube Music.
  - "nowhere (switched off)" in the list means the video plays in no country any more, usually a pre-release single after the album came out. YouTube Music quietly plays another copy. Re-add the song from the album to get a working video.
- **Manual play counts:** if YouTube Music shows many more plays for a song than the video has views, add that number to `csv/view_overrides.json`, keyed by video ID:
  ```json
  "AGkivmOc1WU": {"plays": 758000, "song": "High On Fire - Electric Messiah"}
  ```
  `song` is only there to keep the file readable. The notebook uses `plays` in place of the views, also for regional copies, which then return to the charts.
- **Suspected small copies:** the end of the notebook lists songs that were uploaded at least `LATE_UPLOAD_YEARS` (default 1) year after release and have less than `SUSPECT_SHARE` (default 20%) of the median views of the artist's other songs. Often the label uploaded the song again and most plays are on an older copy. Check these in YouTube Music and add the real count to `csv/view_overrides.json`. Not every suspect is wrong: some are just less popular songs. If the views are right, add the song without `plays`, e.g. `"H8QKNfaPAio": {"song": "Fit For An Autopsy - Mask Maker"}`, so it isn't listed again.
- **Obscure vs. hits:** the `N_SONGS` (default 10) songs with the fewest and the most views, on a log scale.
  - Songs released less than `RECENT_MONTHS` (default 3) months ago are left out of the obscure list, because they haven't had time to collect views. If only the release year is known and the video was uploaded that year, the day after the upload counts as the release.
- **Views by release date:** one dot per song plus the median per decade. With `EXCLUDE_UPLOAD_DATES = True`, songs whose release date is only the upload date are left out.
- **Like/view ratio:** likes per 100 views, summed over all of an artist's songs. Only artists with at least `MIN_SONGS` songs (default 3) are ranked. Songs with hidden likes are left out, and so are songs with a manual play count, because their likes belong to the small copy.
- **Mainstream score:** each song gets 0–100 on a log scale of its views, from `SCORE_MIN_VIEWS` (1,000 views = 0) to `SCORE_MAX_VIEWS` (1 billion = 100), so every 10× more views adds about 17 points. The playlist score is the average, and the notebook also shows the most mainstream and most underground artists.
- **View brackets:** set by `VIEW_EDGES` and `VIEW_LABELS`. The defaults are ≤ 10K, 10K–100K, 100K–1M, 1M–10M, 10M–100M and > 100M views. Writes `csv/song_view_brackets.csv`.
- The counts are a snapshot from the export. Re-export to update them.

### Albums (`07_albums.ipynb`)

- **Which songs count:** only auto-generated `- Topic` videos have an album. Other videos are left out, and the notebook prints how many.
- **Editions:** "Toxicity (Deluxe Edition)" and "Toxicity" count as one album, and so do names that differ only in capitalization. A bracketed suffix with one of the words in `EDITION_WORDS` (deluxe, remaster, anniversary, …) marks an edition. Songs from special editions are listed in their own section.
- **Top albums and albums per artist:** the `TOP_N` (default 20) albums with the most songs, and the artists with songs from the most different albums.
- **Cherry-picked or whole albums:** how many albums you take 1, 2, 3, … songs from. Albums with `MANY_SONGS` (default 5) or more songs share one bar.
- **Release types:** YouTube Music shows whether a release is an album, an EP or a single, but the YouTube Data API doesn't, so the notebook takes the first of these that applies:
  1. a manual entry in `csv/release_overrides.json`;
  2. the type of the artist's release with the same name on [MusicBrainz](#musicbrainz). The notebook finds the artist and fetches their whole discography, usually in two or three requests. Compilations and live albums get their own type. With `LOOKUP_RELEASE_TYPES = False`, only cached releases get a MusicBrainz type;
  3. "EP" in the album name;
  4. a release named like its only song in the playlist counts as a single (it could also be a title track);
  5. everything else counts as an album.

  Only albums are counted in "Top albums" and "Cherry-picked or whole albums"; "Albums per artist" shows EPs, singles, compilations and live albums in their own columns (compilations and live albums only if there are any). The notebook lists all EPs, singles, compilations and live albums with the source of their type, and `csv/album_counts.csv` has a `Type` and a `Type Source` column.
- **Release types per artist:** a chart of the `MIXED_TOP_N` (default 10) artists with the most releases, counting only artists with at least two types of release in the playlist (for example albums and EPs). Each bar is split by type.
- **Manual fixes:** `csv/release_overrides.json` is keyed by `"Artist | Album"` (album without edition suffix, case doesn't matter). `"type"` sets the type (`Album`, `EP`, `Single`, `Compilation` or `Live`); `"part_of"` counts the songs under another release of the same artist, for example singles that came out before the EP they are on:

  ```json
  {
    "Trivium | Struck Dead": {"type": "EP"},
    "Trivium | Bury Me With My Screams": {"part_of": "Struck Dead"}
  }
  ```
- **Singles and title tracks:** YouTube lists a single as an album named like the song, and a title track looks the same. The release type tells them apart. Without one, a song counts as a title track only when another song from that album is in the playlist, and otherwise as "single or title track".

### Added to playlist (`08_added_to_playlist.ipynb`)

- **Playlist growth:** songs added per month, and the playlist's total size over time. Months without new songs show as empty, and the current month is marked as "so far".
- **Discovery lag:** how long after its release each song was added, in brackets from "new release" (within `NEW_RELEASE_DAYS`, default 30) to over 10 years, plus the `N_LIST` (default 10) fastest adds and oldest finds.
  - Two charts show the `TOP_ARTISTS` (default 10) artists with the most new releases, and with the most songs that were over `OLD_SONG_YEARS` (default 10) years old when added.
  - If only the release year is known, the release day is estimated: the day after the video's upload if it was uploaded that year (`- Topic` videos usually go online one day before the release), otherwise the middle of the year.
  - Songs whose release date is only the upload date are left out.
- **Music age over time:** every song by the day it was added and its release date, with the median release date per month, to see whether the added music gets older or newer. Months with fewer than `MIN_MONTH_SONGS` (default 10) songs get no median.
- **Artist discovery:** new artists per month, with the names for the last `RECENT_MONTHS` (default 6) months. An artist counts as new in the month their first song was added.
- **Binges:** at least `BINGE_SONGS` (default 5) songs by one artist with no more than `BINGE_GAP_DAYS` (default 3) days between one add and the next. The chart shows the `TOP_BINGES` (default 15) biggest, and whether the artist was new or already in the playlist.
- The date is the day a song was added, in UTC. A song that was removed and added again counts on the day it was added last.
- Days are shown as `DD.MM.YYYY`. Change `DATE_FORMAT` in the setup cell for another format.

### Countries (`09_countries.ipynb`)

- **Lookup:** YouTube doesn't say where an artist is from, so the country comes from [MusicBrainz](#musicbrainz). It is usually where a band was founded or is based, not necessarily where every member was born.
- **Artists with the same name:** many names are used by several artists. If they aren't all from the same country, the notebook takes the one that released an album from the playlist. If that doesn't settle it, MusicBrainz's first result is used and the artist is listed under "Artists to check". Albums are only known for `- Topic` videos in exports of the current scraper.
- **Songs and artists per country:** a table of all countries and a chart of the `TOP_N` (default 15) countries with the most songs. Writes `csv/country_counts.csv`.
- **Top artists per country:** the `ARTISTS_PER_COUNTRY` (default 5) artists with the most songs from each country.
- **Artists to check:** artists without a country, which are missing from the charts, and artists whose name is shared. The second list links to the MusicBrainz page that was used.
- **Manual fixes:** `csv/country_overrides.json` maps artist names (without `- Topic`, case doesn't matter) to two-letter country codes. `null` means "no single country": the artist is left out and not looked up.

### Genre trends (`10_genre_trends.ipynb`)

Run [03 Genres](#genres-03_genresipynb) first, and again after a new export or after changing `csv/genre_overrides.json`: this notebook reads the buckets in `csv/genre_buckets/`. It warns if they are older than the playlist or the overrides. The country section also needs the results of [09 Countries](#countries-09_countriesipynb) and is skipped without them.

- **Shares:** a share is the part of the songs that has a genre. Songs can be in several genres, so the shares add up to more than 100%. Genres are known per artist, not per song. `SKIP_GENRES` leaves out "metal (broad)" and "rock (broad)", because they contain nearly every song of a metal or rock playlist. The charts show the `TOP_GENRES` (default 15) most common genres.
- **Genres by month added:** each column covers `WINDOW_MONTHS` (default 3) months, the month itself and the ones before it, because the shares of single months jump a lot. Columns with fewer than `MIN_ADDED_SONGS` (default 10) songs stay empty. Playlists that cover more than `MAX_COLUMNS` (default 36) months are shown by quarter or year.
- **What changed:** compares the first half of all songs added with the second half, and lists the genres that changed by at least `MIN_CHANGE` (default 3) percentage points, with the artists behind the change.
- **Genres by release decade:** the share of each genre per decade, and the median release year per genre. Decades with fewer than `MIN_DECADE_SONGS` (default 5) songs stay empty. With `EXCLUDE_UPLOAD_DATES = True` (default), songs whose release date is only the upload date are left out.
- **Genres by country:** the share of each genre among the songs from a country, and the genres each country stands out for compared with the whole playlist. Only countries with at least `MIN_COUNTRY_ARTISTS` (default 3) artists are shown, at most `TOP_COUNTRIES` (default 12).
- **Genres by popularity and length:** the median views and the median song length per genre, with the range of the middle half of the songs. Only genres with at least `MIN_GENRE_SONGS` (default 10) songs are shown. Like in [06 Popularity](#popularity-06_popularityipynb), play counts from `csv/view_overrides.json` replace the views, and regional copies are left out of the views.

### Changes and health check (`11_changes.ipynb`)

- **Older exports:** each run saves a copy of `csv/playlist.csv` in `csv/history/`, named after the date and time of the file, unless the same export is already there. Run the notebook after every new export to build up a history. You can also add older exports yourself, named `YYYY-MM-DD.csv` or `YYYY-MM-DD_HHMM.csv`. The folder is ignored by git.
- **Which export is compared:** the newest one that is at least `MIN_DAYS_APART` (default 7) days older than the current one, or the oldest one if there is none. Set `COMPARE_WITH = "2026-12-13"` to choose one. Exports that share less than `MIN_SHARED` (default 30%) of their songs with the current one are ignored, because they are probably from another playlist.
- **View growth:** the `TOP_N` (default 10) songs with the most new views, in total and in percent. The percentages only include songs that had at least `MIN_OLD_VIEWS` (default 10,000) views before. Manual play counts from `csv/view_overrides.json` are not used.
- **Added, removed and replaced:** a song counts as replaced if its video was removed and another video of the same song was added, for example the album version instead of the single.
- **Health check:** works without an older export too.
  - Deleted or private videos. YouTube hides their title, but the notebook shows it if the song is in an older export.
  - Songs that no longer play in any country, usually pre-release singles that were switched off when the album came out. Add them again from the album.
  - Songs that are in the playlist more than once.

## Further Information

`.gitignore` ignores editor settings (`.vscode/`, `.idea/`), AI assistant files (`CLAUDE.md`, `AGENTS.md`, `.cursor/`, …), Python/Jupyter caches, `.env` and all `*.csv` files except `playlist.csv`, so the generated CSVs are not committed. The `.json` files in `csv/` are committed on purpose: the three [MusicBrainz](#musicbrainz) caches save slow lookups, and the override files contain manual work that can't be regenerated. The caches may be left out later if they get too big.

`VERSION` holds the project version. Notebooks 03, 07 and 09 send it to MusicBrainz as part of their name (`PlaylistScraper/<version>`).

## License

[MIT](LICENSE): you can use, change and share this project, including in your own projects, as long as you keep the copyright notice.
