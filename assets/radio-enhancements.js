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
    installLanguageToggle();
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

  function installLanguageToggle() {
    const nav = $(".site-nav .nav-links");
    if (!nav || $("#siteLanguageToggle")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "siteLanguageToggle";
    button.className = "language-toggle";
    button.setAttribute("aria-label", "Switch website language");
    nav.append(button);

    const themeKey = location.pathname.toLowerCase();
    const theme = themeKey.includes("bus-driver") ? "bus" : themeKey.includes("bhojpuri") ? "bhojpuri" : themeKey.includes("baraat") ? "baraat" : themeKey.includes("bhakti") ? "bhakti" : "kal";
    const names = { kal: "Kal Phir Se", bus: "Bus Driver", bhojpuri: "Bhojpuri Bangers", baraat: "Baraat Beats", bhakti: "Bhakti Mode" };
    const copy = {
      kal: {
        hi: ["Kal Phir Se — 2000s Bollywood, फिर से सुनिए", "पुराने गाने, छत पर ढलती शाम और रेडियो की आवाज़—Kal Phir Se 2000s Bollywood की यादें आपके ब्राउज़र में वापस लाता है। प्ले दबाइए और वही धुनें फिर से सुनिए।", [["2000s बॉलीवुड रेडियो", "2000s के पुराने Bollywood गाने लगातार सुनिए।"], ["रेडियो वाली यादें", "पुराने रेडियो और मोहल्ले की शामों जैसा सादा, यादों भरा माहौल।"], ["हमेशा उपलब्ध", "मुफ़्त सुनिए—किसी अकाउंट या ऐप की ज़रूरत नहीं।"]], "सुनना कैसे शुरू करें?", ["प्लेयर का Play बटन दबाएँ।", "Next और Previous से गाना बदलें।", "गाने YouTube के एम्बेडेड प्लेयर से चलते हैं।"], ["Kal Phir Se क्या है?", "क्या इसे इस्तेमाल करना मुफ़्त है?", "कौन से गाने बजते हैं?", "अगला या पिछला गाना कैसे चलाएँ?", "गाना नहीं चल रहा—क्या करें?", "क्या यह मोबाइल पर काम करता है?", "Change Theme के विकल्प क्या करते हैं?"], ["2000s Bollywood की यादों से बना रेडियो प्लेयर, जो सीधे आपके ब्राउज़र में चलता है।", "हाँ। सुनने के लिए अकाउंट या ऐप की ज़रूरत नहीं। गाने YouTube के एम्बेडेड प्लेयर से चलते हैं।", "प्लेयर में सेट की गई YouTube playlist के गाने shuffle पर चलते हैं। गानों के अधिकार उनके labels, composers और performers के पास रहते हैं।", "प्लेयर के Next और Previous बटन से playlist में गाना बदलें।", "इंटरनेट कनेक्शन देखें और पेज refresh करें। कुछ YouTube वीडियो embed नहीं हो पाते या playlist private/unavailable हो सकती है। प्लेयर का error message मदद करेगा।", "हाँ, यह आधुनिक मोबाइल ब्राउज़र के लिए responsive है। गाना शुरू करने के लिए Play दबाएँ।", "हर विकल्प एक radio theme खोलता है। इस पेज पर लौटने के लिए browser का Back बटन इस्तेमाल करें।"]],
        en: ["Kal Phir Se — 2000s Bollywood, Rebuilt in Sound", "Remember old songs, a rooftop at sunset, and the sound of a radio? Kal Phir Se brings those 2000s Bollywood memories back to your browser. Press play and hear those melodies again.", [["2000s Bollywood Radio", "A continuous playlist of beloved 2000s Bollywood songs."], ["Radio Memories", "A warm, nostalgic mood inspired by old radios and neighbourhood evenings."], ["Always Available", "Listen for free—no account or app required."]], "How to start listening", ["Press Play on the player.", "Use Next and Previous to change songs.", "Songs play through YouTube's embedded player."], ["What is Kal Phir Se?", "Is it free to use?", "Which songs are played?", "How do I skip to the next or previous song?", "A song won't play. What can I do?", "Does it work on mobile?", "What do the Change Theme options do?"], ["A radio player inspired by 2000s Bollywood memories, right in your browser.", "Yes. No account or app is needed. Songs play through YouTube's embedded player.", "Songs from the configured YouTube playlist play in shuffle. Music rights remain with their labels, composers, and performers.", "Use the player's Next and Previous buttons to change songs.", "Check your internet connection and refresh the page. Some YouTube videos cannot be embedded, or a playlist may be private or unavailable. Check the player error message.", "Yes. The site is responsive on modern mobile browsers. Press Play to start listening.", "Each option opens a different radio theme. Use your browser's Back button to return to this page."]]
      },
      bus: {
        hi: ["Bus Driver — हाईवे की रात वाली playlist", "Bus Driver उस एहसास के लिए बना है जब सजी हुई भारतीय बस या ट्रक आधी रात के बाद हाईवे पर दौड़ता है और डैशबोर्ड की लाइटें चमकती हैं। Play दबाएँ और लंबे सफ़र के गाने सुनें।", [["हाईवे रेडियो", "लंबे सफ़र और खुली सड़क के लिए लगातार गाने।"], ["सफ़र वाली यादें", "रात के रास्तों और डैशबोर्ड रेडियो जैसा सुकून।"], ["हमेशा उपलब्ध", "मुफ़्त सुनिए—किसी अकाउंट या ऐप की ज़रूरत नहीं।"]], "सुनना कैसे शुरू करें?", ["प्लेयर का Play बटन दबाएँ।", "Next और Previous से गाना बदलें।", "गाने Supabase Storage से stream होते हैं।"], ["Bus Driver क्या है?", "क्या इसे इस्तेमाल करना मुफ़्त है?", "कौन से गाने बजते हैं?", "अगला या पिछला गाना कैसे चलाएँ?", "गाना नहीं चल रहा—क्या करें?", "क्या यह मोबाइल पर काम करता है?", "Change Theme के विकल्प क्या करते हैं?"], ["लंबे सफ़र के माहौल के लिए बना रेडियो प्लेयर, जो आपके ब्राउज़र में चलता है।", "हाँ। सुनने के लिए अकाउंट या ऐप की ज़रूरत नहीं। गाने Supabase Storage से stream होते हैं।", "Bus Driver के Storage folder के गाने shuffle पर चलते हैं। गानों के अधिकार उनके labels, composers और performers के पास रहते हैं।", "प्लेयर के Next और Previous बटन से playlist में गाना बदलें।", "इंटरनेट देखें और पेज refresh करें। audio files न खुलें तो Supabase bucket access और folder का नाम जाँचें।", "हाँ, यह आधुनिक मोबाइल ब्राउज़र के लिए responsive है। Play दबाकर सुनना शुरू करें।", "हर विकल्प एक अलग radio theme खोलता है। इस पेज पर लौटने के लिए browser का Back बटन दबाएँ।"]],
        en: ["Bus Driver — The Highway Raat Playlist", "Bus Driver is made for the feeling of a decorated Indian bus or truck rolling down the highway after midnight, with dashboard lights glowing. Press play and enjoy songs for the long road ahead.", [["Highway Radio", "A steady soundtrack for long drives and open roads."], ["Memories from the Road", "A peaceful mood inspired by night routes and dashboard radios."], ["Always Available", "Listen for free—no account or app required."]], "How to start listening", ["Press Play on the player.", "Use Next and Previous to change songs.", "Songs stream from Supabase Storage."], ["What is Bus Driver?", "Is it free to use?", "Which songs are played?", "How do I skip to the next or previous song?", "A song won't play. What can I do?", "Does it work on mobile?", "What do the Change Theme options do?"], ["A radio player for long-road journeys, running right in your browser.", "Yes. No account or app is needed. Songs stream from Supabase Storage.", "Songs in the Bus Driver Storage folder play in shuffle. Music rights remain with their labels, composers, and performers.", "Use the player's Next and Previous buttons to change songs.", "Check your connection and refresh. If audio files do not load, check Supabase bucket access and the folder name.", "Yes. The site works on modern mobile browsers. Press Play to start listening.", "Each option opens a different radio theme. Use your browser's Back button to return here."]]
      },
      bhojpuri: {
        hi: ["भोजपुरी Bangers", "भोजपुरी Bangers पर भोजपुरी और बिहारी हिट गानों व DJ रीमिक्स का लगातार mix सुनें—जैसा शादी की बारात, गाँव के मेले या DJ ट्रैक्टर पर बजता है। Play दबाएँ और bass को माहौल बनाने दें।", [["लगातार भोजपुरी Bangers", "भोजपुरी और बिहारी हिट गानों व DJ रीमिक्स का पार्टी mix।"], ["भोजपुरी की यादें", "हर बार आने पर घर की याद दिलाने वाली भोजपुरी पंक्तियाँ।"], ["मुफ़्त, बिना साइन-अप", "मोबाइल या desktop पर चलाएँ—कोई ऐप, अकाउंट या शुल्क नहीं।"]], "सुनना कैसे शुरू करें?", ["प्लेयर का Play बटन दबाएँ।", "Next और Previous से गाना बदलें।", "गाने Supabase Storage से stream होते हैं।"], ["Bhojpuri Bangers क्या है?", "क्या इसे इस्तेमाल करना मुफ़्त है?", "कौन से गाने बजते हैं?", "अगला या पिछला गाना कैसे चलाएँ?", "गाना नहीं चल रहा—क्या करें?", "क्या यह मोबाइल पर काम करता है?", "Change Theme के विकल्प क्या करते हैं?"], ["भोजपुरी हिट गानों की playlist वाला radio player, जो सीधे आपके browser में चलता है।", "हाँ। सुनने के लिए अकाउंट या ऐप की ज़रूरत नहीं। गाने Supabase Storage से stream होते हैं।", "Bhojpuri Bangers Storage folder के गाने shuffle पर चलते हैं। इनके अधिकार labels, composers और performers के पास हैं।", "प्लेयर के Next और Previous बटन से गाना बदलें।", "इंटरनेट देखें और पेज refresh करें। audio न खुले तो Supabase bucket access और folder का नाम जाँचें।", "हाँ, यह आधुनिक मोबाइल ब्राउज़र पर responsive है। Play दबाकर सुनें।", "हर विकल्प एक अलग radio theme खोलता है। इस पेज पर लौटने के लिए browser का Back बटन दबाएँ।"]],
        en: ["Bhojpuri Bangers", "Bhojpuri Bangers streams a non-stop mix of Bhojpuri and Bihari hits and DJ remixes—the kind of music you might hear at a wedding baraat, village fair, or from a decorated DJ tractor. Press play and let the bass set the mood.", [["Bhojpuri Bangers, Non-Stop", "A party-ready mix of Bhojpuri and Bihari hits with DJ remixes."], ["Nostalgic Bhojpuri Quotes", "Rotating Bhojpuri lines bring a little ghar-ki-yaad with every visit."], ["Free, No Sign-Up", "Listen on desktop or mobile—no app, account, or charge."]], "How to start listening", ["Press Play on the player.", "Use Next and Previous to change songs.", "Songs stream from Supabase Storage."], ["What is Bhojpuri Bangers?", "Is it free to use?", "Which songs are played?", "How do I skip to the next or previous song?", "A song won't play. What can I do?", "Does it work on mobile?", "What do the Change Theme options do?"], ["A radio player with a playlist of Bhojpuri hits, right in your browser.", "Yes. No account or app is needed. Songs stream from Supabase Storage.", "Songs in the Bhojpuri Bangers Storage folder play in shuffle. Music rights remain with their labels, composers, and performers.", "Use the player's Next and Previous buttons to change songs.", "Check your connection and refresh. If audio does not load, check Supabase bucket access and the folder name.", "Yes. The site is responsive on modern mobile browsers. Press Play to start listening.", "Each option opens a different radio theme. Use your browser's Back button to return here."]]
      },
      baraat: {
        hi: ["Baraat Beats — शादी वाली मस्ती", "Baraat Beats देसी शादी, बारात और DJ की मस्ती आपके browser में लाता है। Play दबाइए और शादी के गाने व मज़ेदार किस्से सुनिए।", [["शादी वाला रेडियो", "बारात और शादी के यादगार गानों की playlist।"], ["बैंड-बाजा और यादें", "नाच और देसी शादी के मज़ेदार माहौल के साथ।"], ["हमेशा उपलब्ध", "मुफ़्त सुनिए—किसी अकाउंट या ऐप की ज़रूरत नहीं।"]], "सुनना कैसे शुरू करें?", ["प्लेयर का Play बटन दबाएँ।", "Next और Previous से गाना बदलें।", "गाने Supabase Storage से stream होते हैं।"], ["Baraat Beats क्या है?", "क्या इसे इस्तेमाल करना मुफ़्त है?", "कौन से गाने बजते हैं?", "अगला या पिछला गाना कैसे चलाएँ?", "गाना नहीं चल रहा—क्या करें?", "क्या यह मोबाइल पर काम करता है?", "Change Theme के विकल्प क्या करते हैं?"], ["देसी शादी और बारात के गानों से बना radio player, जो आपके browser में चलता है।", "हाँ। सुनने के लिए अकाउंट या ऐप की ज़रूरत नहीं। गाने Supabase Storage से stream होते हैं।", "Baraat Beats Storage folder के गाने shuffle पर चलते हैं। गानों के अधिकार उनके labels, composers और performers के पास रहते हैं।", "प्लेयर के Next और Previous बटन से गाना बदलें।", "इंटरनेट देखें और पेज refresh करें। audio न खुले तो Supabase bucket access और folder का नाम जाँचें।", "हाँ, यह आधुनिक मोबाइल ब्राउज़र पर responsive है। Play दबाकर सुनें।", "हर विकल्प एक अलग radio theme खोलता है। इस पेज पर लौटने के लिए browser का Back बटन दबाएँ।"]],
        en: ["Baraat Beats — Wedding Celebration", "Baraat Beats brings the fun of a desi wedding, baraat, and DJ to your browser. Press play for wedding songs and lively celebration stories.", [["Wedding Radio", "A playlist of memorable baraat and wedding songs."], ["Band, Baaja & Memories", "A lively desi wedding atmosphere full of dance and celebration."], ["Always Available", "Listen for free—no account or app required."]], "How to start listening", ["Press Play on the player.", "Use Next and Previous to change songs.", "Songs stream from Supabase Storage."], ["What is Baraat Beats?", "Is it free to use?", "Which songs are played?", "How do I skip to the next or previous song?", "A song won't play. What can I do?", "Does it work on mobile?", "What do the Change Theme options do?"], ["A radio player of desi wedding and baraat songs, right in your browser.", "Yes. No account or app is needed. Songs stream from Supabase Storage.", "Songs in the Baraat Beats Storage folder play in shuffle. Music rights remain with their labels, composers, and performers.", "Use the player's Next and Previous buttons to change songs.", "Check your connection and refresh. If audio does not load, check Supabase bucket access and the folder name.", "Yes. The site is responsive on modern mobile browsers. Press Play to start listening.", "Each option opens a different radio theme. Use your browser's Back button to return here."]]
      },
      bhakti: {
        hi: ["Bhakti Mode — भक्ति संगीत, रोज़ का सुकून", "Bhakti Mode भजन, आरती और सुकून भरी devotional धुनें आपके browser में लाता है। Play दबाइए और दिन की शुरुआत शांति से कीजिए।", [["भजन और आरती रेडियो", "आरती, भजन और भक्तिमय धुनें लगातार सुनें।"], ["पूजा का सुकून", "घर की पूजा और सुबह की शांति जैसा माहौल।"], ["हमेशा उपलब्ध", "मुफ़्त सुनिए—किसी अकाउंट या ऐप की ज़रूरत नहीं।"]], "सुनना कैसे शुरू करें?", ["प्लेयर का Play बटन दबाएँ।", "Next और Previous से गाना बदलें।", "गाने YouTube के embedded player से चलते हैं।"], ["Bhakti Mode क्या है?", "क्या इसे इस्तेमाल करना मुफ़्त है?", "कौन से गाने बजते हैं?", "अगला या पिछला गाना कैसे चलाएँ?", "गाना नहीं चल रहा—क्या करें?", "क्या यह मोबाइल पर काम करता है?", "Change Theme के विकल्प क्या करते हैं?"], ["भजन और आरती के लिए बना devotional radio player, जो आपके browser में चलता है।", "हाँ। सुनने के लिए अकाउंट या ऐप की ज़रूरत नहीं। गाने YouTube के embedded player से चलते हैं।", "प्लेयर में सेट की गई YouTube playlist के गाने shuffle पर चलते हैं। गानों के अधिकार उनके labels, composers और performers के पास रहते हैं।", "प्लेयर के Next और Previous बटन से playlist में गाना बदलें।", "इंटरनेट देखें और पेज refresh करें। कुछ YouTube वीडियो embed नहीं हो पाते या playlist private/unavailable हो सकती है। प्लेयर का error message देखें।", "हाँ, यह आधुनिक मोबाइल ब्राउज़र पर responsive है। Play दबाकर सुनना शुरू करें।", "हर विकल्प एक अलग radio theme खोलता है। इस पेज पर लौटने के लिए browser का Back बटन दबाएँ।"]],
        en: ["Bhakti Mode — Devotional Music, Daily Peace", "Bhakti Mode brings bhajans, aartis, and peaceful devotional melodies to your browser. Press play and begin your day in a calmer mood.", [["Bhajan & Aarti Radio", "A continuous stream of aartis, bhajans, and devotional melodies."], ["Peace for Prayer Time", "A soothing atmosphere inspired by morning prayers at home."], ["Always Available", "Listen for free—no account or app required."]], "How to start listening", ["Press Play on the player.", "Use Next and Previous to change songs.", "Songs play through YouTube's embedded player."], ["What is Bhakti Mode?", "Is it free to use?", "Which songs are played?", "How do I skip to the next or previous song?", "A song won't play. What can I do?", "Does it work on mobile?", "What do the Change Theme options do?"], ["A devotional radio player for bhajans and aartis, running right in your browser.", "Yes. No account or app is needed. Songs play through YouTube's embedded player.", "Songs from the configured YouTube playlist play in shuffle. Music rights remain with their labels, composers, and performers.", "Use the player's Next and Previous buttons to change songs.", "Check your connection and refresh. Some YouTube videos cannot be embedded, or a playlist may be private or unavailable. Check the player error message.", "Yes. The site is responsive on modern mobile browsers. Press Play to start listening.", "Each option opens a different radio theme. Use your browser's Back button to return here."]]
      }
    };

    const makeHindiEnglishMix = (value) => {
      if (Array.isArray(value)) return value.map(makeHindiEnglishMix);
      if (typeof value !== "string") return value;
      return value
        .replaceAll("सुनना कैसे शुरू करें?", "Listening कैसे start करें?")
        .replaceAll("प्लेयर का Play बटन दबाएँ।", "Player पर Play दबाएँ।")
        .replaceAll("Next और Previous से गाना बदलें।", "Next और Previous से track change करें।")
        .replaceAll("क्या इसे इस्तेमाल करना मुफ़्त है?", "क्या इसे use करना free है?")
        .replaceAll("कौन से गाने बजते हैं?", "कौन से songs play होते हैं?")
        .replaceAll("अगला या पिछला गाना कैसे चलाएँ?", "Next या Previous track कैसे चलाएँ?")
        .replaceAll("गाना नहीं चल रहा—क्या करें?", "Song play नहीं हो रहा—क्या करें?")
        .replaceAll("क्या यह मोबाइल पर काम करता है?", "क्या यह mobile पर काम करता है?")
        .replaceAll("प्लेयर के Next और Previous बटन से playlist में गाना बदलें।", "Player के Next और Previous buttons से playlist में track change करें।")
        .replaceAll("इंटरनेट कनेक्शन देखें और पेज refresh करें।", "Internet connection check करें और page refresh करें।")
        .replaceAll("इंटरनेट देखें और पेज refresh करें।", "Internet check करें और page refresh करें।")
        .replaceAll("मुफ़्त सुनिए—किसी अकाउंट या ऐप की ज़रूरत नहीं।", "Free सुनें—किसी account या app की ज़रूरत नहीं।")
        .replaceAll("हमेशा उपलब्ध", "Always available");
    };
    Object.keys(copy).forEach((key) => { copy[key].hi = makeHindiEnglishMix(copy[key].hi); });

    let language = "hi";
    try { language = localStorage.getItem("radio_site_language_v1") || "hi"; } catch { /* Use Hindi by default. */ }
    window.getRadioSiteLanguage = () => language;
    const themeCopy = copy[theme];
    const baseTitle = document.title;
    function setText(element, value, html = false) {
      if (!element) return;
      if (!element.dataset.languageOriginal) element.dataset.languageOriginal = element.innerHTML;
      if (language === "hi" || language === "en") {
        const key = element.dataset.languageKey || "";
        if (value != null) html ? element.innerHTML = value : element.textContent = value;
        if (key) element.dataset.languageTranslated = language;
      }
    }
    function apply() {
      const values = themeCopy[language];
      button.textContent = language === "hi" ? "EN" : "हि+EN";
      button.setAttribute("aria-label", language === "hi" ? "Switch website to English" : "Switch website to Hindi-English mix");
      document.documentElement.lang = language;
      const navLabels = language === "hi" ? ["About", "FAQ", "💡 Suggestion"] : ["About", "FAQ", "💡 Suggestion"];
      const navItems = nav.querySelectorAll(".nav-action, .suggestion-trigger");
      navItems.forEach((item, i) => { if (navLabels[i]) item.textContent = navLabels[i]; });
      const themeSummary = $(".theme-picker > summary");
      if (themeSummary) themeSummary.childNodes[0].textContent = language === "hi" ? "Theme बदलें" : "Change Theme";
      const moodShortcuts = { "index.html": "🌇 Shaam", "bus-driver.html": "🛣️ Highway", "baraat-beats.html": "🎉 Party", "bhojpuri-bangers.html": "🥁 Desi", "bhakti-mode.html": "🪷 Sukoon" };
      $(".theme-moods")?.querySelectorAll("a").forEach((link) => { const target = new URL(link.href, location.href).pathname.split("/").pop() || "index.html"; if (moodShortcuts[target]) setText(link, moodShortcuts[target]); });
      const rainLabel = $("#rainLabel");
      if (rainLabel) rainLabel.textContent = language === "hi" ? "Baarish?" : "Rain?";
      const chatLabel = $(".chat-quick-link > span:not(.chat-unread-badge)");
      if (chatLabel) chatLabel.textContent = "Live Chat";
      const shareLabel = $("#shareTrigger span");
      if (shareLabel) shareLabel.textContent = "Share";
      const miscLabels = [
        [".misc-popover > .misc-label", language === "hi" ? "Sleep timer" : "Sleep timer"],
        [".misc-popover > span.misc-label", language === "hi" ? "Current song" : "Current Song"],
        ["#favoriteToggle", language === "hi" ? "♡ Favourite में save करें" : "♡ Save Favourite"],
        ["#showSavedTracks", language === "hi" ? "♥ Saved songs" : "♥ Saved Songs"],
        ["#stopAfterSong", language === "hi" ? "इस song के बाद stop करें" : "Stop After This Song"],
        ["#playlistShortcut", language === "hi" ? "♫ Playlist" : "♫ Playlist"],
        ["#expandPlayerToggle", language === "hi" ? "⛶ Player बड़ा करें" : "⛶ Expand player"],
      ];
      miscLabels.forEach(([selector, label]) => {
        const element = $(selector);
        if (element && !element.matches("#showSavedTracks")) setText(element, label);
        else if (element?.matches("#showSavedTracks")) {
          const count = $("#savedTracksCount", element)?.textContent || "0";
          element.innerHTML = `${label} <span id="savedTracksCount">${count}</span>`;
        }
      });
      const sleepOptions = $("#sleepPicker")?.querySelectorAll(".sleep-option") || [];
      sleepOptions.forEach((option) => {
        const minutes = Number(option.dataset.sleepValue);
        option.textContent = minutes === 0 ? "Off" : `${minutes} min`;
      });
      const sleepSummary = $("#sleepTimerSummary");
      if (sleepSummary && $("#sleepTimer")?.value === "0") sleepSummary.textContent = "Off";
      const controls = [
        ["#prev", language === "hi" ? "Previous track" : "Previous song"],
        ["#play", language === "hi" ? "Play song" : "Play song"],
        ["#next", language === "hi" ? "Next track" : "Next song"],
      ];
      controls.forEach(([selector, label]) => { const el = $(selector); if (el) el.setAttribute("aria-label", label); });
      $("#shareTrigger")?.setAttribute("aria-label", language === "hi" ? "अभी चल रहा song share करें" : "Share the currently playing song");
      $("#miscToggle")?.setAttribute("aria-label", language === "hi" ? "Player options" : "Player options");
      $("#volumeRange")?.setAttribute("aria-label", language === "hi" ? "Volume level" : "Volume level");
      const quote = $("#quote");
      const discovery = $("#moodDiscovery");
      if (discovery) {
        const moods = language === "hi" ? { "index.html": "Shaam ki yaadein", "bus-driver.html": "Highway ki raat", "bhojpuri-bangers.html": "Desi dance energy", "baraat-beats.html": "Shaadi ka celebration", "bhakti-mode.html": "Bhajan aur sukoon" } : { "index.html": "Shaam ki nostalgia", "bus-driver.html": "Highway ki raat", "bhojpuri-bangers.html": "Desi dance energy", "baraat-beats.html": "Wedding celebration", "bhakti-mode.html": "Bhajan aur sukoon" };
        const heading = $(".mood-discovery-heading .eyebrow", discovery); if (heading) setText(heading, language === "hi" ? "Abhi playing" : "NOW TUNING");
        const intro = $(".mood-discovery-heading > p", discovery); if (intro) setText(intro, language === "hi" ? "Apne next moment ke liye ek radio choose करें।" : "Pick a radio for your next moment.");
        const surprise = $(".surprise-radio-button", discovery); if (surprise) setText(surprise, language === "hi" ? "✦ Surprise me" : "✦ Surprise me");
        discovery.querySelectorAll(".mood-card").forEach((card) => { const target = new URL(card.href, location.href).pathname.split("/").pop() || "index.html"; const label = $(".mood-card-copy small", card); if (label && moods[target]) setText(label, moods[target]); });
      }
      const chatDialog = $("#liveChatDialog");
      if (chatDialog) {
        setText($("#liveChatTitle", chatDialog), "Live Chat");
        const chatStatus = $("#liveChatStatus", chatDialog); if (chatStatus && /connect|जुड़/i.test(chatStatus.textContent)) setText(chatStatus, language === "hi" ? "Chat से connect हो रहे हैं…" : "Connecting to chat…");
        chatDialog.querySelectorAll(".live-chat-name-label").forEach((label) => setText(label, language === "hi" ? "आपका name" : "Your name"));
        const chatName = $("#liveChatName", chatDialog); if (chatName) chatName.placeholder = language === "hi" ? "Chat में दिखने वाला name" : "Name shown in chat";
        const chatEmpty = $("#liveChatEmpty", chatDialog); if (chatEmpty && /Chat messages|चैट संदेश/i.test(chatEmpty.textContent)) setText(chatEmpty, language === "hi" ? "Chat messages यहाँ दिखेंगे।" : "Chat messages will appear here.");
        const chatMessage = $("#liveChatMessage", chatDialog); if (chatMessage) chatMessage.placeholder = language === "hi" ? "अपना message लिखें…" : "Type a message…";
      }
      const suggestionDialog = $("#suggestionDialog");
      if (suggestionDialog) {
        setText($("#suggestionTitle", suggestionDialog), "💡 Website Suggestion");
        const prompt = $(".live-chat-header p", suggestionDialog); if (prompt) setText(prompt, language === "hi" ? "बताएँ कि आप क्या improve या add करना चाहेंगे।" : "Tell us what you’d like to improve or add.");
        const introBubble = $(".suggestion-bubble p", suggestionDialog); if (introBubble) setText(introBubble, language === "hi" ? "Website में बदलाव, new feature या किसी improvement के लिए अपना suggestion भेजें।" : "Share your ideas for changes, features, or anything that would make the website better.");
        const categoryLabel = $("label[for='suggestionCategoryPicker']", suggestionDialog); if (categoryLabel) setText(categoryLabel, "Message type");
        const songRequest = $("#suggestionCategory", suggestionDialog)?.value === "song_request";
        const categoryName = songRequest ? "Song request" : "Website suggestion";
        setText($("#suggestionCategoryPicker", suggestionDialog), categoryName);
        suggestionDialog.querySelectorAll("[data-category]").forEach((option) => setText(option, option.dataset.category === "song_request" ? "Song request" : "Website suggestion"));
        const suggestionName = $("#suggestionName", suggestionDialog); if (suggestionName) suggestionName.placeholder = language === "hi" ? "अपना name" : "Name";
        const suggestionText = $("#suggestionMessage", suggestionDialog); if (suggestionText) suggestionText.placeholder = language === "hi" ? "अपना suggestion लिखें…" : "Type your suggestion…";
      }
      const about = $("#about");
      const faq = $("#faq");
      const set = (selector, text, root = document) => setText($(selector, root), text);
      set("#aboutTitle", values[0]);
      set("#about > p", values[1], about);
      const features = $(".feature-row", about)?.querySelectorAll("article") || [];
      features.forEach((card, i) => {
        if (values[2][i]) { setText($("h3", card), values[2][i][0]); setText($("p", card), values[2][i][1]); }
      });
      const headings = about?.querySelectorAll(":scope > h2") || [];
      if (headings[1]) setText(headings[1], values[3]);
      about?.querySelectorAll(".steps-list p").forEach((item, i) => setText(item, values[4][i]));
      set(".eyebrow", language === "hi" ? "Know more" : "NEED TO KNOW", faq);
      const faqTitle = $("#faqTitle", faq);
      if (faqTitle) setText(faqTitle, `${names[theme]} <span>FAQ</span>`, true);
      set("#faq > p", language === "hi" ? "Player, playlist aur listening se जुड़े common सवाल।" : "Common questions about the player, playlist, and listening.", faq);
      faq?.querySelectorAll("details").forEach((detail, i) => {
        if (values[5][i]) setText($("summary", detail), values[5][i]);
        if (values[6][i]) setText($("p", detail), values[6][i]);
      });
      const back = $(".back-to-radio", faq);
      if (back) setText(back, language === "hi" ? "↑ Radio पर वापस जाएँ" : "↑ Back to radio");
      const disclaimer = $(".site-disclaimer");
      if (disclaimer) setText(disclaimer, language === "hi" ? "Disclaimer: Audio YouTube के embedded player से चलता है या Supabase Storage से stream होता है। सभी music rights संबंधित labels, composers और performers के पास हैं। Song credits film soundtrack listings से लिए गए हैं।" : "Disclaimer: Audio plays through YouTube's embedded player or streams from Supabase Storage. All music rights stay with the respective labels, composers, and performers. Song credits are compiled from film soundtrack listings.");
      const sub = $(".site-footer-subtitle");
      if (sub) setText(sub, language === "hi" ? `${names[theme]} · Music Radio` : sub.dataset.languageOriginal || sub.textContent);
      const powered = $(".powered-by");
      if (powered) setText(powered, language === "hi" ? "Made by · <span>Uditanshu Kumar</span>" : "Powered By · <span>Uditanshu Kumar</span>", true);
      const contact = $(".site-contact");
      if (contact && contact.childElementCount) {
        const label = [...contact.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        if (label) label.textContent = language === "hi" ? "Contact: " : "contact: ";
      }
      if (quote) quote.lang = language;
      document.title = language === "hi" ? `${names[theme]} · Music Radio` : baseTitle;
      try { localStorage.setItem("radio_site_language_v1", language); } catch { /* Keep the current page language. */ }
    }
    button.addEventListener("click", () => { language = language === "hi" ? "en" : "hi"; apply(); });
    apply();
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
