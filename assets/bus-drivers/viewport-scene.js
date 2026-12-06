(() => {
  const frame = document.getElementById("busSceneFrame");
  if (!frame) return;

  const scenes = [
    { max: 13 / 20, src: "nh48_bus_9x16_mobile_hero.html" },
    { max: 9 / 10, src: "nh48_bus_3x4_sidebar_card.html" },
    { max: 11 / 10, src: "nh48_bus_1x1_square_card.html" },
    { max: 8 / 5, src: "nh48_bus_4x3_tablet_card.html" },
    { max: 21 / 10, src: "nh48_bus_16x9_desktop_hero.html" },
    { max: 7 / 2, src: "nh48_bus_21x9_ultrawide_banner.html" },
    { max: Infinity, src: "nh48_bus_4x1_slim_header.html" },
  ];

  const controls = {
    playing: true,
    speed: Number(document.querySelector("[data-bus-speed].is-active")?.dataset.busSpeed || 1),
    highBeam: false,
    showDust: true,
    theme: document.querySelector("[data-bus-theme].is-active")?.dataset.busTheme || "royal",
  };
  let activeSrc = "";

  const sendControls = () => {
    frame.contentWindow?.postMessage(
      { channel: "bus-driver-scene", controls },
      window.location.origin,
    );
  };

  const selectScene = () => {
    const ratio = window.innerWidth / Math.max(window.innerHeight, 1);
    const selected = scenes.find((scene) => ratio <= scene.max);
    const src = `assets/bus-drivers/${selected.src}`;
    if (src !== activeSrc) {
      activeSrc = src;
      frame.src = src;
    } else {
      sendControls();
    }
  };

  frame.addEventListener("load", sendControls);
  window.addEventListener("resize", selectScene, { passive: true });
  selectScene();

  const playButton = document.getElementById("busPlayPause");
  const playIcon = document.getElementById("busPlayIcon");
  const playText = document.getElementById("busPlayText");
  playButton?.addEventListener("click", () => {
    controls.playing = !controls.playing;
    if (playIcon) playIcon.textContent = controls.playing ? "❚❚" : "▶";
    if (playText) playText.textContent = controls.playing ? "Pause Animation" : "Play Animation";
    playButton.setAttribute("aria-pressed", String(controls.playing));
    sendControls();
  });

  document.querySelectorAll("[data-bus-speed]").forEach((button) => {
    button.addEventListener("click", () => {
      controls.speed = Number(button.dataset.busSpeed) || 1;
      document.querySelectorAll("[data-bus-speed]").forEach((option) => {
        const active = option === button;
        option.classList.toggle("is-active", active);
        option.setAttribute("aria-pressed", String(active));
      });
      sendControls();
    });
  });

  const highBeamButton = document.getElementById("busHighBeam");
  highBeamButton?.addEventListener("click", () => {
    controls.highBeam = !controls.highBeam;
    highBeamButton.classList.toggle("is-active", controls.highBeam);
    highBeamButton.setAttribute("aria-pressed", String(controls.highBeam));
    sendControls();
  });

  const dustButton = document.getElementById("busDust");
  dustButton?.addEventListener("click", () => {
    controls.showDust = !controls.showDust;
    dustButton.classList.toggle("is-active", controls.showDust);
    dustButton.setAttribute("aria-pressed", String(controls.showDust));
    sendControls();
  });

  document.querySelectorAll("[data-bus-theme]").forEach((button) => {
    button.addEventListener("click", () => {
      controls.theme = button.dataset.busTheme;
      document.querySelectorAll("[data-bus-theme]").forEach((option) => {
        const active = option === button;
        option.classList.toggle("is-active", active);
        option.setAttribute("aria-pressed", String(active));
      });
      sendControls();
    });
  });
})();
