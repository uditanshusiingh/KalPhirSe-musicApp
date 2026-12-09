(() => {
  const RECENT_KEY = "radio_recent_tracks_v1";
  const HANDOFF_KEY = "radio_playback_handoff_v1";
  const MAX_RECENT = 25;
  const $ = (selector, root = document) => root.querySelector(selector);

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private mode can disable storage. */ }
  }
  function getTheme() {
    const path = location.pathname.toLowerCase();
    if (path.includes("bhojpuri")) return "Bhojpuri Bangers";
    if (path.includes("bus-driver")) return "Bus Driver";
    if (path.includes("baraat")) return "Baraat Beats";
    if (path.includes("bhakti")) return "Bhakti Mode";
    return "Kal Phir Se";
  }
  function activeTrack() {
    const player = window.radioPlayer;
    if (!player) return null;
    const info = player.getVideoData?.() || {};
    const id = info.video_id || info.url || "";
    const title = info.title || $("#now")?.textContent?.trim() || "";
    if (!id && !title) return null;
    const catalog = window.radioTrackCatalog || [];
    const track = catalog.find((item) => item.url === id || item.id === id) || {};
    return {
      id: track.url || track.id || id,
      title: track.title || title || "Radio track",
      cover: track.cover || info.cover || $("#cover")?.src || "",
      theme: getTheme(),
      playedAt: Date.now(),
    };
  }
  function isPlaying() {
    try { return window.radioPlayer?.getPlayerState?.() === window.YT?.PlayerState?.PLAYING; }
    catch { return false; }
  }
  function addRecent(track) {
    if (!track?.id || !track.title) return;
    const list = read(RECENT_KEY, []).filter((item) => item.id !== track.id || item.theme !== track.theme);
    list.unshift({ ...track, playedAt: Date.now() });
    write(RECENT_KEY, list.slice(0, MAX_RECENT));
    document.dispatchEvent(new CustomEvent("radio:recent-updated"));
  }

  // Save current radio position before a theme link or refresh unloads this page.
  window.addEventListener("pagehide", () => {
    const track = activeTrack();
    if (!track) return;
    addRecent(track);
    write(HANDOFF_KEY, {
      ...track,
      time: Number(window.radioPlayer?.getCurrentTime?.()) || 0,
      volume: Number(window.radioPlayer?.getVolume?.()) || 60,
      wasPlaying: isPlaying(),
      from: location.pathname,
      sourceIsStorage: /^https?:/i.test(track.id || ""),
      savedAt: Date.now(),
    });
  });

  window.restoreRadioHandoff = (player = window.radioPlayer) => {
    const state = read(HANDOFF_KEY, null);
    if (!state || !player || Date.now() - state.savedAt > 30 * 60 * 1000) return false;
    // Do not let one theme's YouTube playlist replace another theme's playlist.
    if (state.theme !== getTheme()) {
      write(HANDOFF_KEY, null);
      return false;
    }
    // Keep a handoff for one restore only, so a normal reload cannot loop forever.
    write(HANDOFF_KEY, null);
    try {
      const sourceIsStorageUrl = state.sourceIsStorage ?? /^https?:/i.test(state.id || "");
      const targetIsStorage = Array.isArray(window.radioTrackCatalog);
      const targetHasTrack = (window.radioTrackCatalog || []).some((track) => track.url === state.id || track.id === state.id);
      // A direct audio URL cannot be loaded into a YouTube iframe, and vice versa.
      if (sourceIsStorageUrl !== targetIsStorage || (sourceIsStorageUrl && !targetHasTrack)) return false;
      if (state.id) player.loadVideoById?.(state.id);
      player.setVolume?.(state.volume);
      window.setTimeout(() => {
        try {
          player.seekTo?.(state.time || 0, true);
          if (state.wasPlaying) {
            player.playVideo?.();
            const message = $("#msg");
            if (message) {
              message.textContent = "Pichhla gaana yahin se resume ho raha hai. Autoplay block ho to Play dabayein.";
              message.hidden = false;
              window.setTimeout(() => { if (message.textContent.startsWith("Pichhla gaana")) message.hidden = true; }, 6000);
            }
          }
        } catch { /* User can resume with the visible Play control. */ }
      }, 900);
      return true;
    } catch { return false; }
  };

  function installTrackBrowser() {
    const popover = $("#miscPopover");
    if (!popover || $("#browseTracks")) return;
    const divider = document.createElement("div");
    divider.className = "misc-divider";
    const button = document.createElement("button");
    button.className = "misc-option";
    button.id = "browseTracks";
    button.type = "button";
    button.textContent = "♫ Playlist & Recently Played";
    popover.append(divider, button);

    document.body.insertAdjacentHTML("beforeend", `
      <dialog class="action-dialog radio-library-dialog" id="radioLibrary" aria-labelledby="radioLibraryTitle">
        <button class="dialog-close" id="radioLibraryClose" type="button" aria-label="Close playlist">×</button>
        <h2 id="radioLibraryTitle">♫ Playlist</h2>
        <div class="radio-library-tabs" role="tablist" aria-label="Track lists">
          <button type="button" role="tab" aria-selected="true" data-list="playlist">Playlist</button>
          <button type="button" role="tab" aria-selected="false" data-list="recent">Recently Played</button>
        </div>
        <label class="sr-only" for="radioLibrarySearch">Search songs</label>
        <input class="radio-library-search" id="radioLibrarySearch" type="search" placeholder="Search songs…" autocomplete="off">
        <div class="radio-library-list" id="radioLibraryList" role="list"></div>
        <p class="radio-library-empty" id="radioLibraryEmpty" hidden></p>
      </dialog>`);

    const dialog = $("#radioLibrary");
    const list = $("#radioLibraryList");
    const empty = $("#radioLibraryEmpty");
    const search = $("#radioLibrarySearch");
    let mode = "playlist";
    let renderedCurrentId = "";
    function catalog() {
      const supplied = window.radioTrackCatalog;
      if (Array.isArray(supplied) && supplied.length) return supplied.map((t) => ({ id: t.url || t.id, title: t.title, cover: t.cover, theme: getTheme() }));
      const ids = window.radioPlayer?.getPlaylist?.() || [];
      const current = activeTrack();
      return ids.map((id, index) => ({ id, title: current?.id === id ? current.title : `Playlist track ${index + 1}`, theme: getTheme() }));
    }
    function playTrack(track) {
      const player = window.radioPlayer;
      if (!player || !track.id) return;
      if (window.radioTrackCatalog?.length && typeof player.loadVideoById === "function") {
        player.loadVideoById(track.id);
      } else if (typeof player.loadVideoById === "function") {
        player.loadVideoById(track.id);
      } else {
        player.playVideoAt?.(Math.max(0, catalog().findIndex((item) => item.id === track.id)));
      }
      if (dialog.open) dialog.close();
    }
    function render() {
      const source = mode === "recent" ? read(RECENT_KEY, []) : catalog();
      const query = search.value.trim().toLocaleLowerCase();
      const items = source.filter((track) => `${track.title} ${track.theme}`.toLocaleLowerCase().includes(query));
      list.replaceChildren();
      items.forEach((track) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "radio-library-item";
        row.setAttribute("role", "listitem");
        row.dataset.trackId = String(track.id || "");
        const title = document.createElement("span");
        title.textContent = track.title || "Radio track";
        const meta = document.createElement("small");
        meta.textContent = mode === "recent" ? `${track.theme || "Radio"} · ${new Date(track.playedAt).toLocaleString()}` : track.theme || getTheme();
        row.dataset.meta = meta.textContent;
        row.append(title, meta);
        row.addEventListener("click", () => playTrack(track));
        list.append(row);
      });
      updateNowPlaying();
      empty.hidden = items.length > 0;
      empty.textContent = mode === "recent" ? "Abhi recently played gaane nahi hain." : "Playlist abhi load ho rahi hai. Thodi der baad dobara kholen.";
    }
    function updateNowPlaying() {
      const currentId = String(activeTrack()?.id || "");
      renderedCurrentId = currentId;
      list.querySelectorAll(".radio-library-item").forEach((row) => {
        const active = Boolean(currentId && row.dataset.trackId === currentId);
        row.classList.toggle("is-now-playing", active);
        if (active) row.setAttribute("aria-current", "true"); else row.removeAttribute("aria-current");
        const meta = row.querySelector("small");
        if (meta) meta.textContent = active ? `▶ NOW PLAYING · ${mode === "recent" ? "Recently played" : getTheme()}` : row.dataset.meta;
      });
    }
    button.addEventListener("click", () => { mode = "playlist"; search.value = ""; render(); dialog.showModal(); });
    $("#radioLibraryClose").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    search.addEventListener("input", render);
    dialog.querySelectorAll("[data-list]").forEach((tab) => tab.addEventListener("click", () => {
      mode = tab.dataset.list;
      dialog.querySelectorAll("[data-list]").forEach((item) => item.setAttribute("aria-selected", String(item === tab)));
      search.value = "";
      render();
    }));
    document.addEventListener("radio:recent-updated", () => { if (dialog.open && mode === "recent") render(); });
    window.setInterval(() => {
      if (dialog.open && String(activeTrack()?.id || "") !== renderedCurrentId) updateNowPlaying();
      if (isPlaying()) {
        const track = activeTrack();
        const current = track?.id;
        if (current && current !== window.__lastRecentTrackId) {
          window.__lastRecentTrackId = current;
          addRecent(track);
        }
      }
    }, 5000);
  }

  function installMoodDiscovery() {
    const quote = $("#quote");
    if (!quote || $("#moodDiscovery")) return;
    const pages = [
      { file: "index.html", name: "Kal Phir Se", mood: "Shaam ki nostalgia", emoji: "🌇", image: "assets/backgrounds/image.png" },
      { file: "bus-driver.html", name: "Bus Driver", mood: "Highway ki raat", emoji: "🚌", image: "assets/bus-drivers/Gemini_Generated_Image_xc5j20xc5j20xc5j.png" },
      { file: "bhojpuri-bangers.html", name: "Bhojpuri Bangers", mood: "Desi dance energy", emoji: "🥁", image: "assets/bhojpuri-bangers/Square Thumbnail and Card.webp" },
      { file: "baraat-beats.html", name: "Baraat Beats", mood: "Wedding celebration", emoji: "🎉", image: "assets/Shadi Masala/Square Thumbnail & Card.webp" },
      { file: "bhakti-mode.html", name: "Bhakti Mode", mood: "Bhajan aur sukoon", emoji: "🪷", image: "assets/bhakti-song/Square Thumbnail & Card.webp" },
    ];
    const currentPath = location.pathname.split("/").pop() || "index.html";
    const current = pages.find((page) => page.file === currentPath) || pages[0];
    const section = document.createElement("section");
    section.className = "mood-discovery";
    section.id = "moodDiscovery";
    section.setAttribute("aria-labelledby", "moodDiscoveryTitle");
    const heading = document.createElement("div");
    heading.className = "mood-discovery-heading";
    heading.innerHTML = '<span class="eyebrow">NOW TUNING</span><h2 id="moodDiscoveryTitle">' + current.emoji + " " + current.name + '</h2><p>Pick a radio for your next moment.</p>';
    const surprise = document.createElement("button");
    surprise.className = "surprise-radio-button";
    surprise.type = "button";
    surprise.textContent = "✦ Surprise me";
    surprise.addEventListener("click", () => {
      const player = window.radioPlayer;
      const catalog = window.radioTrackCatalog || [];
      const playlist = player?.getPlaylist?.() || [];
      const trackCount = catalog.length || playlist.length;
      if (trackCount && player?.playVideoAt && Math.random() < 0.45) {
        player.playVideoAt(Math.floor(Math.random() * trackCount));
        return;
      }
      const otherPages = pages.filter((page) => page.file !== currentPath);
      const next = otherPages[Math.floor(Math.random() * otherPages.length)];
      if (next) location.href = next.file;
    });
    heading.append(surprise);
    const cards = document.createElement("div");
    cards.className = "mood-discovery-grid";
    pages.forEach((page) => {
      const link = document.createElement("a");
      link.className = "mood-card";
      link.href = page.file;
      link.setAttribute("aria-label", page.name + " — " + page.mood);
      if (page.file === currentPath) { link.classList.add("is-current"); link.setAttribute("aria-current", "page"); }
      const image = document.createElement("img"); image.src = page.image; image.alt = ""; image.loading = "lazy";
      const copy = document.createElement("span"); copy.className = "mood-card-copy";
      const title = document.createElement("strong"); title.textContent = page.emoji + " " + page.name;
      const mood = document.createElement("small"); mood.textContent = page.mood;
      copy.append(title, mood);
      const marker = document.createElement("span"); marker.className = "mood-card-marker"; marker.setAttribute("aria-hidden", "true"); marker.textContent = page.file === currentPath ? "✓" : "→";
      link.append(image, copy, marker); cards.append(link);
    });
    section.append(heading, cards);
    quote.insertAdjacentElement("afterend", section);
  }

  function installPlayerShortcuts() {
    const misc = $("#miscToggle");
    const radio = $("#radio");
    if (!misc || !radio) return;
    const miscControl = misc.closest(".misc-control");
    if (miscControl && !$("#playlistShortcut")) {
      const shortcut = document.createElement("button");
      shortcut.id = "playlistShortcut";
      shortcut.className = "playlist-shortcut";
      shortcut.type = "button";
      shortcut.textContent = "♫ Playlist";
      shortcut.setAttribute("aria-label", "Open playlist and recently played songs");
      shortcut.title = "Playlist & Recently Played";
      shortcut.addEventListener("click", () => $("#browseTracks")?.click());
      miscControl.insertAdjacentElement("beforebegin", shortcut);
    }
    misc.setAttribute("aria-label", "Player options and expand controls");
    const popover = $("#miscPopover");
    if (popover && !$("#expandPlayerToggle")) {
      const divider = document.createElement("div"); divider.className = "misc-divider";
      const expand = document.createElement("button");
      expand.id = "expandPlayerToggle";
      expand.className = "misc-option";
      expand.type = "button";
      expand.setAttribute("aria-pressed", "false");
      expand.textContent = "⛶ Expand player";
      expand.addEventListener("click", () => {
        const expanded = radio.classList.toggle("radio-expanded");
        expand.setAttribute("aria-pressed", String(expanded));
        expand.textContent = expanded ? "⛶ Restore player size" : "⛶ Expand player";
      });
      popover.append(divider, expand);
    }
  }

  function install() {
    installLegalFooter();
    const themeMenu = $(".theme-menu");
    if (themeMenu) {
      const currentPath = location.pathname.split("/").pop() || "index.html";
      const themeArt = {
        "index.html": "assets/backgrounds/image.png",
        "bus-driver.html": "assets/bus-drivers/Gemini_Generated_Image_xc5j20xc5j20xc5j.png",
        "bhojpuri-bangers.html": "assets/bhojpuri-bangers/Square Thumbnail and Card.webp",
        "baraat-beats.html": "assets/Shadi Masala/Square Thumbnail & Card.webp",
        "bhakti-mode.html": "assets/bhakti-song/Square Thumbnail & Card.webp",
      };
      const themeNames = {
        "index.html": "Kal Phir Se",
        "bus-driver.html": "Bus Driver",
        "bhojpuri-bangers.html": "Bhojpuri Bangers",
        "baraat-beats.html": "Baraat Beats",
        "bhakti-mode.html": "Bhakti Mode",
      };
      const links = [...themeMenu.querySelectorAll("a[href]")];
      links.forEach((link) => {
        const linkPath = new URL(link.href, location.href).pathname.split("/").pop() || "index.html";
        if (linkPath === currentPath) link.setAttribute("aria-current", "page");
        const originalLabel = link.textContent.trim();
        const artwork = document.createElement("img");
        artwork.className = "theme-option-art";
        artwork.src = themeArt[linkPath] || "";
        artwork.alt = "";
        artwork.loading = "lazy";
        const label = document.createElement("span");
        label.className = "theme-option-label";
        label.textContent = originalLabel || themeNames[linkPath] || "Radio theme";
        link.replaceChildren(artwork, label);
      });
      const welcome = document.createElement("div");
      welcome.className = "theme-menu-welcome";
      welcome.innerHTML = '<div><strong>New here?</strong><span>Choose a vibe for your moment.</span></div><button type="button" aria-label="Dismiss welcome hint">×</button>';
      try { welcome.hidden = localStorage.getItem("radio_theme_welcome_dismissed") === "1"; } catch { /* Keep the hint visible if storage is unavailable. */ }
      welcome.querySelector("button").addEventListener("click", () => {
        welcome.hidden = true;
        try { localStorage.setItem("radio_theme_welcome_dismissed", "1"); } catch { /* Dismiss for this visit. */ }
      });
      const moods = document.createElement("div");
      moods.className = "theme-moods";
      moods.setAttribute("aria-label", "Choose a listening mood");
      moods.innerHTML = '<a href="index.html">🌇 Shaam</a><a href="bus-driver.html">🛣️ Highway</a><a href="baraat-beats.html">🎉 Party</a><a href="bhojpuri-bangers.html">🥁 Desi</a><a href="bhakti-mode.html">🪷 Sukoon</a>';
      themeMenu.prepend(welcome, moods);
    }
    installTrackBrowser();
    installMoodDiscovery();
    installPlayerShortcuts();
    const trackCopy = $(".track-copy");
    if (trackCopy && !$(".track-visualizer", trackCopy)) {
      const visualizer = document.createElement("div");
      visualizer.className = "track-visualizer";
      visualizer.setAttribute("aria-hidden", "true");
      visualizer.innerHTML = "<i></i><i></i><i></i><i></i><i></i>";
      trackCopy.append(visualizer);
    }
    if (trackCopy && !$(".radio-status-pill", trackCopy)) {
      const pill = document.createElement("span");
      pill.className = "radio-status-pill";
      pill.setAttribute("aria-live", "polite");
      trackCopy.prepend(pill);
      const radio = $("#radio");
      const status = $("#msg");
      const updatePlaybackStatus = () => {
        const loading = status?.classList.contains("is-loading");
        const error = status?.classList.contains("is-error");
        const playing = radio?.classList.contains("on");
        pill.textContent = loading ? "LOADING" : error ? "CHECK PLAYER" : playing ? "ON AIR" : "READY";
        pill.classList.toggle("is-on", Boolean(playing));
        pill.classList.toggle("is-error", Boolean(error));
      };
      new MutationObserver(updatePlaybackStatus).observe(radio, { attributes: true, attributeFilter: ["class"] });
      if (status) new MutationObserver(updatePlaybackStatus).observe(status, { attributes: true, childList: true, characterData: true, subtree: true });
      updatePlaybackStatus();
    }
    const cover = $("#cover");
    if (cover) {
      const page = location.pathname.split("/").pop() || "index.html";
      const fallbackArt = {
        "index.html": "assets/backgrounds/image.png",
        "bus-driver.html": "assets/bus-drivers/Gemini_Generated_Image_xc5j20xc5j20xc5j.png",
        "bhojpuri-bangers.html": "assets/bhojpuri-bangers/Square Thumbnail and Card.webp",
        "baraat-beats.html": "assets/Shadi Masala/Square Thumbnail & Card.webp",
        "bhakti-mode.html": "assets/bhakti-song/Square Thumbnail & Card.webp",
      }[page];
      cover.classList.add("artwork-loading");
      cover.addEventListener("load", () => cover.classList.remove("artwork-loading"));
      cover.addEventListener("error", () => {
        cover.classList.remove("artwork-loading");
        if (fallbackArt && !cover.dataset.fallbackApplied) {
          cover.dataset.fallbackApplied = "true";
          cover.src = fallbackArt;
        }
      });
      if (cover.complete && cover.naturalWidth) cover.classList.remove("artwork-loading");
    }
    const status = $("#msg");
    if (status) {
      const updateStatusStyle = () => {
        const text = status.textContent.toLocaleLowerCase();
        const loading = /(load|loading|गरम हो रहा|गााने load|गाने load|हो रहे हैं|खुल रहा)/i.test(text);
        const failed = /(error|failed|नहीं खुल|गड़बड़ी|नहीं चल|permission|denied|unavailable|access|folder|playlist)/i.test(text);
        status.classList.toggle("is-loading", !status.hidden && loading);
        status.classList.toggle("is-error", !status.hidden && failed && !loading);
      };
      new MutationObserver(updateStatusStyle).observe(status, { attributes: true, childList: true, characterData: true, subtree: true });
      updateStatusStyle();
    }
    if (status && !$("#radioRetry")) {
      const retry = document.createElement("button");
      retry.id = "radioRetry";
      retry.type = "button";
      retry.className = "radio-retry";
      retry.textContent = "Retry playback";
      retry.hidden = true;
      status.insertAdjacentElement("afterend", retry);
      retry.addEventListener("click", () => {
        const radio = window.radioPlayer;
        if (!radio) return;
        try {
          if (window.retryStoragePlaylist) {
            retry.disabled = true;
            window.retryStoragePlaylist().catch((error) => {
              const message = $("#msg");
              if (message) { message.textContent = error.message || "Playlist load nahi ho payi."; message.hidden = false; }
            }).finally(() => { retry.disabled = false; });
          } else radio.playVideo?.();
        } catch { /* Keep the retry control available. */ }
      });
      new MutationObserver(() => {
        const text = status.textContent.toLowerCase();
        retry.hidden = status.hidden || !/(error|audio|storage|playlist|permission|denied|access|folder|failed|fetch|नहीं खुल|गड़बड़ी|नहीं चल)/i.test(text);
      }).observe(status, { attributes: true, childList: true, characterData: true, subtree: true });
    }
    installShareCurrentTrack();
    // Storage catalogs arrive asynchronously; keep the search/list button live.
    document.addEventListener("radio:catalog-ready", () => {
      if ($("#radioLibrary")?.open) $("#radioLibrarySearch")?.dispatchEvent(new Event("input"));
    });
  }

  function installLegalFooter() {
    const footer = $(".site-footer");
    if (!footer || $("#siteLegalDialog")) return;
    const links = document.createElement("nav");
    links.className = "site-legal-links";
    links.setAttribute("aria-label", "Legal information");
    links.innerHTML = '<button type="button" data-legal-open="copyright">Copyright</button><button type="button" data-legal-open="licensing">Music &amp; Licensing</button><button type="button" data-legal-open="terms">Terms</button><button type="button" data-legal-open="privacy">Privacy</button>';
    const copyright = document.createElement("p");
    copyright.className = "site-copyright";
    copyright.innerHTML = `© ${new Date().getFullYear()} ${getTheme()} · Site content rights reserved.`;
    const contact = $(".site-contact", footer);
    if (contact) { contact.insertAdjacentElement("afterend", links); links.insertAdjacentElement("afterend", copyright); }
    else footer.append(links, copyright);

    const dialog = document.createElement("dialog");
    dialog.className = "content-dialog legal-dialog";
    dialog.id = "siteLegalDialog";
    dialog.setAttribute("aria-labelledby", "siteLegalTitle");
    dialog.innerHTML = '<button class="dialog-close" type="button" aria-label="Close legal information">×</button><p class="eyebrow">SITE INFORMATION</p><h2 id="siteLegalTitle"></h2><div class="legal-copy"></div>';
    document.body.append(dialog);
    const title = $("#siteLegalTitle", dialog);
    const content = $(".legal-copy", dialog);
    const policies = {
      copyright: {
        title: "Copyright Notice",
        html: `<p>© ${new Date().getFullYear()} Uditanshu Kumar. The website’s original layout, text, and original artwork are protected unless another owner is credited.</p><p>All songs played on this website—including recordings, music, lyrics, performer names, and album artwork—belong to their original sources and respective rights holders, such as the relevant labels, music companies, composers, publishers, and performers. We do not claim these songs as our own. This website is made only to let listeners enjoy the music; playing a track here does not transfer ownership or give anyone permission to copy, download, redistribute, or use it commercially.</p><p>Rights holders are welcome to contact us directly before taking further steps, where practical. Send a notice to <a href="mailto:uditsingh9939@gmail.com?subject=Copyright%20notice%20-%20Kal%20Phir%20Se">uditsingh9939@gmail.com</a> with: (1) the work you own or represent, (2) the exact page and track/file link, (3) your name and contact details, (4) a short explanation of your rights or authority, and (5) the action requested. We will review a sufficiently detailed notice promptly and may disable access to the identified material while checking it. A request for prior contact is not a condition on anyone’s legal rights and cannot guarantee that legal action will not be taken.</p><p>For a copyright concern or removal request, email <a href="mailto:uditsingh9939@gmail.com">uditsingh9939@gmail.com</a> with the track/page details and your rights-holder or representative information.</p>`
      },
      licensing: {
        title: "Music & Licensing",
        html: `<p>This website is made for listening to songs. Some tracks play through YouTube embedded playlists, while some audio files are streamed from Supabase Storage. A file being available here does not mean this site owns it or has transferred any music rights.</p><p>All songs and related recordings remain the property of their original sources and respective rights holders, including the relevant labels, music companies, composers, publishers, and performers. We do not claim the songs as our own, and this site does not grant visitors a licence to download, copy, redistribute, remix, or commercially use them. YouTube playback is also subject to YouTube’s terms and availability.</p><p><strong>Rights-holder notice:</strong> Rights holders may email <a href="mailto:uditsingh9939@gmail.com?subject=Copyright%20notice%20-%20Kal%20Phir%20Se">uditsingh9939@gmail.com</a> before taking further steps where practical. Please include the copyrighted work, exact track/page or file URL, your contact details, your ownership or authority, and the removal or other action requested. We will promptly review a sufficiently detailed notice and may temporarily disable access while reviewing it. This is a voluntary contact route only; it does not require a rights holder to warn us first, waive any rights, or guarantee protection from legal action.</p><p>The website operator should keep or stream audio only where authorised by the relevant rights holders or otherwise permitted by law. For licensing questions or a removal request, contact <a href="mailto:uditsingh9939@gmail.com">uditsingh9939@gmail.com</a>.</p><p class="legal-source">Reference: <a href="https://www.indiacode.nic.in/indiacode/handle/123456789/1367?col=123456789%2F1362&view_type=search" target="_blank" rel="noopener noreferrer">India Code — Copyright Act, 1957</a>.</p>`
      },
      terms: {
        title: "Terms of Use",
        html: `<p>By using this website, you agree to use it lawfully and not to disrupt the player, attempt unauthorised access, or misuse chat, suggestions, or other features. Do not submit abusive content, spam, advertisements, or links through chat or suggestion forms.</p><p>Audio and external services are provided as available. Tracks, playlists, features, and availability may change; playback can depend on YouTube, Supabase, your browser, and your network. Do not record, copy, redistribute, or commercially use music from this site unless you have permission from its rights holders.</p><p>We may remove content or restrict a feature to protect users, rights holders, or the service. For questions, email <a href="mailto:uditsingh9939@gmail.com">uditsingh9939@gmail.com</a>.</p><p class="legal-source">These terms are general site information, not legal advice.</p>`
      },
      privacy: {
        title: "Privacy Policy",
        html: `<p><strong>Information handled:</strong> If you use Live Chat or submit a suggestion, the text you send is stored in Supabase so the feature can work. Chat messages are configured for automatic deletion after six hours. Suggestions may remain in the private admin inbox until the site owner deletes them. Please do not include sensitive personal information.</p><p><strong>On your device:</strong> The site may use browser local storage for saved favourites, recently played tracks, and playback preferences. These remain in your browser and can be cleared through its site-data settings.</p><p><strong>Service providers:</strong> Audio may load from YouTube embeds or Supabase Storage. Supabase also supports chat, suggestions, and the live visitor count. Those providers may receive technical information such as your IP address and browser/device data when your browser connects to them; their own privacy terms apply.</p><p><strong>Your choices:</strong> You can avoid optional chat and suggestion features, clear this site’s local storage, and contact us to ask about a message or suggestion you submitted. Email <a href="mailto:uditsingh9939@gmail.com">uditsingh9939@gmail.com</a>.</p><p class="legal-source">Provider policies: <a href="https://support.google.com/youtube/answer/9315727" target="_blank" rel="noopener noreferrer">YouTube privacy information</a> · <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer">Supabase Privacy Policy</a>.</p>`
      }
    };
    links.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-legal-open]");
      if (!trigger) return;
      const policy = policies[trigger.dataset.legalOpen];
      if (!policy) return;
      title.textContent = policy.title;
      content.innerHTML = policy.html;
      dialog.showModal();
    });
    $(".dialog-close", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  }

  function installShareCurrentTrack() {
    const button = $("#shareTrigger");
    if (!button || button.dataset.currentSongShare) return;
    button.dataset.currentSongShare = "true";
    button.title = "Share the currently playing song";
    // The pages also define an inline generic-share handler; replace it so one tap
    // consistently shares the active song instead of racing two share actions.
    button.onclick = null;
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      const track = activeTrack();
      const theme = getTheme();
      const shareUrl = new URL(location.href);
      shareUrl.hash = "radio";
      const data = {
        title: track?.title ? `${track.title} · ${theme}` : `${theme} Radio`,
        text: track?.title ? `Now playing: ${track.title} on ${theme}.` : `Listen to ${theme} Radio.`,
        url: shareUrl.href,
      };
      const feedback = $("#shareStatus");
      try {
        if (navigator.share) {
          await navigator.share(data);
          if (feedback) feedback.textContent = "Song share menu opened.";
        } else {
          const text = `${data.text} ${data.url}`;
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
          else {
            const temporary = document.createElement("textarea"); temporary.value = text; temporary.style.position = "fixed"; temporary.style.opacity = "0"; document.body.append(temporary); temporary.select();
            if (!document.execCommand("copy")) throw new Error("Copy unavailable");
            temporary.remove();
          }
          if (feedback) feedback.textContent = "Song and radio link copied.";
        }
      } catch (error) {
        if (error.name !== "AbortError" && feedback) feedback.textContent = "Song link could not be shared.";
      }
      if (feedback) window.setTimeout(() => { feedback.textContent = ""; }, 2500);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true });
  else install();
})();
