# Kal Phir Se

A responsive radio website with multiple music themes. Depending on the theme, audio streams from YouTube or Supabase Storage.

## Themes

- **Kal Phir Se** — `index.html`, with the Bollywood playlist and responsive radio player.
- **Bhojpuri Bangers** — `bhojpuri-bangers.html`, with a Bhojpuri playlist, responsive artwork, and Bhojpuri quote cards.
- **Bus Driver** — `bus-driver.html`, with an animated low-poly Indian highway background, speed, lighting, dust, and bus livery controls over the scene.

Use **Change Theme** in the navigation to switch between the radio themes.

## Run locally

This is a static site and does not need a build step or package installation. From the project folder, start a local server:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>. The theme pages are available at:

- <http://localhost:8000/bhojpuri-bangers.html>
- <http://localhost:8000/bus-driver.html>

## Live Chat setup

Live Chat and the live visitor count use Supabase Realtime. They will connect after a Supabase project is configured.

1. Create a Supabase project.
2. In **Authentication → Sign In / Providers**, enable **Anonymous Sign-Ins**.
3. Open **SQL Editor** and run [`supabase/live-chat.sql`](supabase/live-chat.sql). It also creates a Supabase Cron job that clears all chat messages every six hours.
4. Run [`supabase/website-suggestions.sql`](supabase/website-suggestions.sql) to create the private suggestion inbox. Run it after `live-chat.sql` because it reuses the same content filter.
5. Copy the project URL and the public **publishable** key (or legacy anon key) into `assets/live-chat-config.js`:

   ```js
   window.LIVE_CHAT_CONFIG = {
     supabaseUrl: "https://YOUR-PROJECT.supabase.co",
     publishableKey: "YOUR_PUBLIC_KEY",
   };
   ```

The visitor count appears as a number in the navbar on all theme pages and counts connected browser tabs across those pages. It shows `—` if Supabase is not configured or the Realtime connection is unavailable.

Never put a `service_role` key in browser code. Anonymous visitors can read and send public chat messages; each browser signs in anonymously, and the database limits each identity to one message every two seconds. Links, common Hindi/English abusive terms, and common unsolicited promotion phrases are rejected both in the chat UI and by a database trigger. Names are user supplied and are not verified. Re-run `supabase/live-chat.sql` to apply database-side filtering.

The **Suggestion** button opens a private chat-style form. Suggestions use the same link, abuse, and spam filters as Live Chat and are stored in `public.website_suggestions`; visitors can submit but cannot read the inbox. Review submissions in Supabase **Table Editor → website_suggestions**. Each anonymous session can submit at most one suggestion every 30 seconds.

The Suggestion form also accepts song requests. To use the admin inbox and manage the three Storage playlists, run [`supabase/admin-tools.sql`](supabase/admin-tools.sql) after `website-suggestions.sql`. Re-run this SQL after admin schema updates; it adds archiving, playlist ordering, and the private activity log. Enable Email sign-in in Supabase Auth, add the site's `/admin.html` URL to the Auth redirect allowlist, then open `/admin.html` and request a sign-in link for `uditsingh9939@gmail.com`. The dashboard supports inbox search/date/type/status filters, bulk archive/restore/delete, track preview/reorder/upload/delete, and an activity log. Uploads show progress and avoid overwriting duplicate names. Admin sessions lock after 15 minutes idle; sign-out controls can end this device's session or all sessions. It does not expose admin access to visitors.

The player options menu includes a searchable playlist and a Recently Played list. Storage themes show their discovered file names; YouTube playlists show numbered entries because this site does not include a YouTube Data API key for public song titles. Playback handoff stores the active track and time across reloads/theme changes when the destination can play the same track; browsers may require tapping Play to resume audio.

## Playlists

The Kal Phir Se YouTube playlist ID is set near the top of its page script:

- Kal Phir Se: `PLIe5yDqy9hn4` in `index.html`

Bhojpuri Bangers now streams audio files from the public `KalPhirSe` bucket's `bhojpuri-bangers/` folder. It discovers audio files in that folder on page load and shuffles them. If the folder cannot be listed, run [`supabase/bhojpuri-bangers-storage.sql`](supabase/bhojpuri-bangers-storage.sql) in the Supabase SQL Editor; the policy only permits listing this folder. Add more audio files to that folder and reload the page.

Bus Driver streams audio files from the same bucket's `bus-driver/` folder and discovers new files on page load. If Supabase denies folder listing, run [`supabase/bus-driver-storage.sql`](supabase/bus-driver-storage.sql) in the SQL Editor. Add audio files to that folder and reload the page.

Baraat Beats streams audio files from the same bucket's `baraat-beats/` folder and discovers new files on page load. If Supabase denies folder listing, run [`supabase/baraat-beats-storage.sql`](supabase/baraat-beats-storage.sql) in the SQL Editor. Add audio files to that folder and reload the page.

## Assets

- `assets/backgrounds/` contains the Kal Phir Se background variants.
- `assets/bhojpuri-bangers/` contains Bhojpuri Bangers artwork variants selected for different viewport shapes.
- `assets/icons/` contains the PWA icons.
- `assets/support/` contains the support QR image.

The service worker in `sw.js` caches the pages and local assets for offline use after they have been downloaded.
