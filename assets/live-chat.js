(() => {
  const openButtons = document.querySelectorAll(".chat-quick-link");
  if (!openButtons.length) return;
  const unreadBadges = document.querySelectorAll(".chat-unread-badge");
  const unreadKey = "kal_phir_se_chat_unread_count";
  let unreadCount = 0;
  try { unreadCount = Math.max(0, Number(localStorage.getItem(unreadKey)) || 0); } catch (error) { /* Storage can be unavailable in private browsing. */ }

  function renderUnreadCount() {
    unreadBadges.forEach((badge) => {
      badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      badge.hidden = unreadCount === 0;
    });
  }

  function setUnreadCount(count) {
    unreadCount = Math.max(0, count);
    renderUnreadCount();
    try { localStorage.setItem(unreadKey, String(unreadCount)); } catch (error) { /* Keep the count in memory for this page view. */ }
  }

  renderUnreadCount();

  document.body.insertAdjacentHTML("beforeend", `
    <dialog class="live-chat-dialog" id="liveChatDialog" aria-labelledby="liveChatTitle">
      <header class="live-chat-header">
        <div><h2 id="liveChatTitle">Live Chat</h2><p id="liveChatStatus" role="status">Connecting to chat…</p></div>
        <button class="live-chat-close" id="liveChatClose" type="button" aria-label="Close chat">×</button>
      </header>
      <label class="live-chat-name-label" for="liveChatName">Your name</label>
      <input class="live-chat-name" id="liveChatName" maxlength="24" autocomplete="nickname" placeholder="Name shown in chat">
      <div class="live-chat-messages" id="liveChatMessages" role="log" aria-live="polite" aria-relevant="additions text">
        <p class="live-chat-empty" id="liveChatEmpty">Chat messages will appear here.</p>
      </div>
      <form class="live-chat-compose" id="liveChatForm">
        <label class="sr-only" for="liveChatMessage">Type a message</label>
        <input id="liveChatMessage" maxlength="500" autocomplete="off" placeholder="Type a message…" disabled>
        <button id="liveChatSend" type="submit" aria-label="Send message" disabled>➤</button>
      </form>
      <p class="live-chat-feedback" id="liveChatFeedback" aria-live="polite"></p>
    </dialog>
  `);

  const dialog = document.querySelector("#liveChatDialog");
  const status = document.querySelector("#liveChatStatus");
  const messages = document.querySelector("#liveChatMessages");
  const empty = document.querySelector("#liveChatEmpty");
  const nameInput = document.querySelector("#liveChatName");
  const messageInput = document.querySelector("#liveChatMessage");
  const form = document.querySelector("#liveChatForm");
  const sendButton = document.querySelector("#liveChatSend");
  const feedback = document.querySelector("#liveChatFeedback");
  const nameKey = "kal_phir_se_chat_name";
  let client = null;
  let user = null;
  let initializePromise = null;
  let subscription = null;
  const seenMessages = new Set();

  try { nameInput.value = localStorage.getItem(nameKey) || ""; } catch (error) { /* Storage can be unavailable in private browsing. */ }

  function setStatus(message, connected = false) {
    status.textContent = message;
    status.classList.toggle("is-connected", connected);
  }

  function renderMessage(message) {
    const messageId = String(message.id);
    if (seenMessages.has(messageId)) return false;
    seenMessages.add(messageId);
    empty.hidden = true;

    const item = document.createElement("article");
    item.className = "live-chat-message" + (user && message.user_id === user.id ? " is-mine" : "");
    item.dataset.messageId = messageId;
    const heading = document.createElement("div");
    heading.className = "live-chat-message-meta";
    const sender = document.createElement("strong");
    sender.textContent = message.display_name || "Guest";
    const time = document.createElement("time");
    const date = new Date(message.created_at);
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    heading.append(sender, time);
    const body = document.createElement("p");
    body.textContent = message.message;
    item.append(heading, body);
    messages.append(item);
    while (messages.querySelectorAll(".live-chat-message").length > 100) {
      messages.querySelector(".live-chat-message")?.remove();
    }
    messages.scrollTop = messages.scrollHeight;
    return true;
  }

  async function initializeChat() {
    const config = window.LIVE_CHAT_CONFIG || {};
    if (!config.supabaseUrl || !config.publishableKey) {
      setStatus("Chat backend setup required — see README.md.");
      feedback.textContent = "Add your Supabase project URL and public key to assets/live-chat-config.js, then run supabase/live-chat.sql.";
      return;
    }
    if (!window.supabase?.createClient) {
      setStatus("Chat service library could not load.");
      feedback.textContent = "Check your internet connection and reload the page.";
      return;
    }

    client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      user = data.user;
    } else {
      user = sessionData.session.user;
    }

    messageInput.disabled = false;
    sendButton.disabled = false;
    setStatus("Connecting…");
    subscription = client
      .channel("public-live-chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_chat_messages" }, ({ new: row }) => {
        const added = renderMessage(row);
        if (added && user && row.user_id !== user.id && !dialog.open) setUnreadCount(unreadCount + 1);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "live_chat_messages" }, ({ old: row }) => {
        const messageId = String(row.id);
        seenMessages.delete(messageId);
        messages.querySelector(`[data-message-id="${messageId}"]`)?.remove();
        if (!messages.querySelector(".live-chat-message")) empty.hidden = false;
      })
      .subscribe((state) => {
        if (state === "SUBSCRIBED") setStatus("Connected · messages are live", true);
        if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") setStatus("Connection lost · trying again…");
      });

    const { data, error } = await client
      .from("live_chat_messages")
      .select("id,user_id,display_name,message,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    data.reverse().forEach(renderMessage);
  }

  function connectChat() {
    if (!initializePromise) {
      initializePromise = initializeChat().catch((error) => {
        console.error("Live chat connection failed:", error);
        setStatus("Chat could not connect.");
        feedback.textContent = error.message || "Check the Supabase chat setup and try again.";
        initializePromise = null;
      });
    }
    return initializePromise;
  }

  openButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      setUnreadCount(0);
      if (!dialog.open) dialog.showModal();
      connectChat();
      window.setTimeout(() => messageInput.focus(), 80);
    });
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== unreadKey) return;
    unreadCount = Math.max(0, Number(event.newValue) || 0);
    renderUnreadCount();
  });

  document.querySelector("#liveChatClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  nameInput.addEventListener("input", () => {
    try { localStorage.setItem(nameKey, nameInput.value.trim().slice(0, 24)); } catch (error) { /* Name remains available for this page view. */ }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const displayName = nameInput.value.trim().slice(0, 24);
    const message = messageInput.value.trim();
    if (!displayName) {
      feedback.textContent = "Enter your name before sending.";
      nameInput.focus();
      return;
    }
    if (!message || !client || !user) return;

    sendButton.disabled = true;
    feedback.textContent = "Sending…";
    try {
      const { error } = await client.from("live_chat_messages").insert({
        user_id: user.id,
        display_name: displayName,
        message,
      });
      if (error) throw error;
      messageInput.value = "";
      feedback.textContent = "";
    } catch (error) {
      feedback.textContent = error.message || "Message could not be sent. Try again.";
    } finally {
      sendButton.disabled = false;
      messageInput.focus();
    }
  });

  dialog.addEventListener("close", () => {
    if (subscription && client) client.removeChannel(subscription);
    subscription = null;
    initializePromise = null;
    client = null;
    user = null;
    seenMessages.clear();
    messages.querySelectorAll(".live-chat-message").forEach((message) => message.remove());
    empty.hidden = false;
    messageInput.disabled = true;
    sendButton.disabled = true;
    setStatus("Disconnected");
    feedback.textContent = "";
  });
})();
