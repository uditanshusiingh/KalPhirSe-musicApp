# Kal Phir Se

A responsive Bollywood radio website for revisiting the songs and memories of the 2000s. Audio plays through YouTube's embedded player; the site does not host music files.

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

## Playlists

The YouTube playlist IDs are set near the top of each page's script:

- Kal Phir Se: `PLIe5yDqy9hn4` in `index.html`
- Bhojpuri Bangers: `PLHbA-0asZ05w` in `bhojpuri-bangers.html`

## Assets

- `assets/backgrounds/` contains the Kal Phir Se background variants.
- `assets/bhojpuri-bangers/` contains Bhojpuri Bangers artwork variants selected for different viewport shapes.
- `assets/icons/` contains the PWA icons.
- `assets/support/` contains the support QR image.

The service worker in `sw.js` caches the pages and local assets for offline use after they have been downloaded.
