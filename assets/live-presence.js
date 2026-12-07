(() => {
  const label = document.querySelector("#onlineCount");
  const pill = label?.closest(".online-pill");
  if (!label || !pill) return;

  const setUnavailable = () => {
    label.textContent = "—";
    label.setAttribute("aria-label", "Visitor count unavailable");
    pill.dataset.onlineState = "offline";
    pill.title = "Live visitor count is unavailable";
  };

  const config = window.LIVE_CHAT_CONFIG || {};
  if (!config.supabaseUrl || !config.publishableKey || !window.supabase?.createClient) {
    setUnavailable();
    return;
  }

  const makeVisitorKey = () => window.crypto?.randomUUID?.() || `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let visitorKey;
  try {
    visitorKey = sessionStorage.getItem("live_presence_visitor_key");
    if (!visitorKey) {
      visitorKey = makeVisitorKey();
      sessionStorage.setItem("live_presence_visitor_key", visitorKey);
    }
  } catch (error) {
    visitorKey = makeVisitorKey();
  }

  const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const channel = client.channel("website-active-visitors", {
    config: { presence: { key: visitorKey } },
  });

  channel.on("presence", { event: "sync" }, () => {
    const activeVisitors = Object.keys(channel.presenceState()).length;
    label.textContent = activeVisitors.toLocaleString();
    label.setAttribute("aria-label", `${activeVisitors.toLocaleString()} visitors online`);
    pill.dataset.onlineState = "online";
    pill.title = `${activeVisitors.toLocaleString()} active website visitors online`;
  });

  channel.subscribe(async (state) => {
    if (state === "SUBSCRIBED") {
      try {
        await channel.track({ connected_at: new Date().toISOString() });
      } catch (error) {
        console.error("Live visitor count could not start:", error);
        setUnavailable();
      }
    } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
      setUnavailable();
    }
  });
})();
