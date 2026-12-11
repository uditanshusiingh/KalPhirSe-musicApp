(() => {
  const triggers = document.querySelectorAll(".suggestion-trigger");
  if (!triggers.length) return;

  document.body.insertAdjacentHTML("beforeend", `
    <dialog class="live-chat-dialog suggestion-dialog" id="suggestionDialog" aria-labelledby="suggestionTitle">
      <header class="live-chat-header">
        <div><h2 id="suggestionTitle">💡 Website Suggestion</h2><p>Tell us what you’d like to improve or add.</p></div>
        <button class="live-chat-close" id="suggestionClose" type="button" aria-label="Close suggestions">×</button>
      </header>
      <div class="suggestion-messages" id="suggestionMessages" role="log" aria-live="polite">
        <article class="suggestion-bubble"><strong>Kal Phir Se</strong><p>Share your ideas for changes, features, or anything that would make the website better.</p></article>
      </div>
      <label class="live-chat-name-label" for="suggestionCategoryPicker">Message type</label>
      <details class="suggestion-category-picker">
        <summary id="suggestionCategoryPicker" aria-label="Message type">Website suggestion</summary>
        <div class="suggestion-category-menu" role="listbox" aria-label="Message type">
          <button type="button" role="option" data-category="suggestion" aria-selected="true">Website suggestion</button>
          <button type="button" role="option" data-category="song_request" aria-selected="false">Song request</button>
        </div>
      </details>
      <select class="sr-only" id="suggestionCategory" aria-hidden="true" tabindex="-1">
        <option value="suggestion">Website suggestion</option>
        <option value="song_request">Song request</option>
      </select>
      <label class="live-chat-name-label" for="suggestionName">Your name</label>
      <input class="live-chat-name" id="suggestionName" maxlength="24" autocomplete="nickname" placeholder="Name">
      <form class="live-chat-compose" id="suggestionForm">
        <label class="sr-only" for="suggestionMessage">Write your suggestion</label>
        <textarea id="suggestionMessage" maxlength="500" placeholder="Type your suggestion…" required></textarea>
        <button id="suggestionSend" type="submit" aria-label="Send suggestion">➤</button>
      </form>
      <p class="live-chat-feedback" id="suggestionFeedback" aria-live="polite"></p>
    </dialog>
  `);

  const dialog = document.querySelector("#suggestionDialog");
  const form = document.querySelector("#suggestionForm");
  const nameInput = document.querySelector("#suggestionName");
  const messageInput = document.querySelector("#suggestionMessage");
  const sendButton = document.querySelector("#suggestionSend");
  const feedback = document.querySelector("#suggestionFeedback");
  const messages = document.querySelector("#suggestionMessages");
  const categoryInput = document.querySelector("#suggestionCategory");
  const categoryPicker = document.querySelector(".suggestion-category-picker");
  const categorySummary = document.querySelector("#suggestionCategoryPicker");
  const nameKey = "website_suggestion_name";
  let client;
  let user;

  categoryPicker.addEventListener("click", (event) => {
    const option = event.target.closest("[data-category]");
    if (!option) return;
    categoryInput.value = option.dataset.category;
    categorySummary.textContent = option.textContent.trim();
    categoryPicker.querySelectorAll("[data-category]").forEach((item) => {
      item.setAttribute("aria-selected", String(item === option));
    });
    categoryPicker.open = false;
  });
  document.addEventListener("click", (event) => {
    if (categoryPicker.open && !categoryPicker.contains(event.target)) categoryPicker.open = false;
  });
  dialog.addEventListener("close", () => { categoryPicker.open = false; });

  try { nameInput.value = localStorage.getItem(nameKey) || ""; } catch (error) { /* Keep working when storage is unavailable. */ }

  function resizeMessageInput() {
    messageInput.style.height = "44px";
    const nextHeight = Math.min(messageInput.scrollHeight, 132);
    messageInput.style.height = `${nextHeight}px`;
    messageInput.classList.toggle("is-overflowing", messageInput.scrollHeight > 132);
  }

  messageInput.addEventListener("input", resizeMessageInput);

  async function connect() {
    const config = window.LIVE_CHAT_CONFIG || {};
    if (!config.supabaseUrl || !config.publishableKey || !window.supabase?.createClient) {
      feedback.textContent = "Suggestion service setup is required. Please try again later.";
      return false;
    }
    if (!client) {
      client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
    }
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (data.session) user = data.session.user;
    else {
      const result = await client.auth.signInAnonymously();
      if (result.error) throw result.error;
      user = result.data.user;
    }
    return true;
  }

  triggers.forEach((trigger) => trigger.addEventListener("click", (event) => {
    event.preventDefault();
    if (!dialog.open) dialog.showModal();
  }));

  document.querySelector("#suggestionClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  nameInput.addEventListener("input", () => {
    try { localStorage.setItem(nameKey, nameInput.value.trim().slice(0, 24)); } catch (error) { /* Name remains for this page view. */ }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const displayName = nameInput.value.trim().slice(0, 24);
    const message = messageInput.value.trim();
    if (!displayName) {
      feedback.textContent = "Please enter your name.";
      nameInput.focus();
      return;
    }
    if (!message) return;
    if (message.length > 500) {
      feedback.textContent = "Suggestion 500 characters se chhota rakhein.";
      return;
    }
    const ruleError = window.getChatMessageRuleError?.(message);
    if (ruleError) {
      feedback.textContent = ruleError;
      messageInput.focus();
      return;
    }

    sendButton.disabled = true;
    feedback.textContent = "Sending…";
    try {
      if (!await connect()) return;
      const { error } = await client.from("website_suggestions").insert({
        user_id: user.id,
        display_name: displayName,
        message,
        category: categoryInput.value,
        theme: document.body.dataset.theme || document.body.className || "website",
      });
      if (error) throw error;

      const bubble = document.createElement("article");
      bubble.className = "suggestion-bubble is-mine";
      const sender = document.createElement("strong");
      sender.textContent = displayName;
      const body = document.createElement("p");
      body.textContent = message;
      const sent = document.createElement("small");
      sent.textContent = "Sent";
      bubble.append(sender, body, sent);
      messages.append(bubble);
      messages.scrollTop = messages.scrollHeight;
      messageInput.value = "";
      categoryInput.value = "suggestion";
      categorySummary.textContent = "Website suggestion";
      categoryPicker.querySelectorAll("[data-category]").forEach((item) => item.setAttribute("aria-selected", String(item.dataset.category === "suggestion")));
      resizeMessageInput();
      feedback.textContent = "Suggestion sent. Thank you!";
    } catch (error) {
      console.error("Suggestion submission failed:", error);
      feedback.textContent = error.message || "Suggestion send nahi ho saki. Thodi der baad try karein.";
    } finally {
      sendButton.disabled = false;
      messageInput.focus();
    }
  });
})();
