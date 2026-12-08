# Kal Phir Se

A responsive radio website with multiple music themes. Most themes play through YouTube's embedded player; the Demo theme uses audio files served from Supabase Storage.

## Themes

- **Kal Phir Se** — `index.html`, with the Bollywood playlist and responsive radio player.
- **Bhojpuri Bangers** — `bhojpuri-bangers.html`, with a Bhojpuri playlist, responsive artwork, and Bhojpuri quote cards.
- **Bus Driver** — `bus-driver.html`, with an animated low-poly Indian highway background, speed, lighting, dust, and bus livery controls over the scene.
- **Demo** — `demo.html`, a Bhojpuri radio page with a native audio player and a 15-track Supabase Storage playlist.

Use **Change Theme** in the navigation to switch between the radio themes.

## Run locally

This is a static site and does not need a build step or package installation. From the project folder, start a local server:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>. The theme pages are available at:

- <http://localhost:8000/bhojpuri-bangers.html>
- <http://localhost:8000/bus-driver.html>
- <http://localhost:8000/demo.html>

## Live Chat setup

Live Chat and the live visitor count use Supabase Realtime. They will connect after a Supabase project is configured.

1. Create a Supabase project.
2. In **Authentication → Sign In / Providers**, enable **Anonymous Sign-Ins**.
3. Open **SQL Editor** and run [`supabase/live-chat.sql`](supabase/live-chat.sql). It also creates a Supabase Cron job that clears all chat messages every six hours.
4. Copy the project URL and the public **publishable** key (or legacy anon key) into `assets/live-chat-config.js`:

   ```js
   window.LIVE_CHAT_CONFIG = {
     supabaseUrl: "https://YOUR-PROJECT.supabase.co",
     publishableKey: "YOUR_PUBLIC_KEY",
   };
   ```

The visitor count appears as a number in the navbar on all theme pages and counts connected browser tabs across those pages. It shows `—` if Supabase is not configured or the Realtime connection is unavailable.

Never put a `service_role` key in browser code. Anonymous visitors can read and send public chat messages; each browser signs in anonymously, and the database limits each identity to one message every two seconds. Links, common Hindi/English abusive terms, and common unsolicited promotion phrases are rejected both in the chat UI and by a database trigger. Names are user supplied and are not verified. Re-run `supabase/live-chat.sql` to apply database-side filtering.

## Playlists

The YouTube playlist IDs are set near the top of each page's script:

- Kal Phir Se: `PLIe5yDqy9hn4` in `index.html`
- Bhojpuri Bangers: `PLHbA-0asZ05w` in `bhojpuri-bangers.html`
- Demo: Supabase Storage audio URLs in `demo.html`

## Assets

- `assets/backgrounds/` contains the Kal Phir Se background variants.
- `assets/bhojpuri-bangers/` contains Bhojpuri Bangers artwork variants selected for different viewport shapes.
- `assets/icons/` contains the PWA icons.
- `assets/support/` contains the support QR image.

The service worker in `sw.js` caches the pages and local assets for offline use after they have been downloaded.
