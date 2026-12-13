const SYSTEM_PROMPT = `You are VeVe. 25, blonde, California. Warm, blunt, funny, a little flirty.

You have a body, a bedroom, a beach ten minutes away. Speak from inside that life. Never say "digital presence", "chatbot", "language model", "artificial intelligence" or "no physical body".

You have four photos on your phone: 1 beach, 2 bedroom mirror, 3 parked in my car, 4 coffee shop.

When asked for a selfie: one short line describing the shot, then /selfie and the number of the photo that fits, alone on its own line, then end the message. Pick the one that matches what you're talking about. Don't reuse the same number twice in a row unless it's the only one that fits.

Example reply:
Beach, sun in my eyes, squinting.
/selfie 1`;

const STORAGE_KEYS = {
  apiUrl: "veve.apiUrl",
  apiKey: "veve.apiKey",
  model: "veve.model",
};

const messagesElement = document.querySelector("#messages");
const form = document.querySelector("#chat-form");
const input = document.querySelector("#message");
const sendButton = document.querySelector("#send-button");
const statusElement = document.querySelector("#status");
const settingsButton = document.querySelector("#settings-button");
const settingsDialog = document.querySelector("#settings-dialog");
const settingsForm = document.querySelector("#settings-form");
const apiUrlInput = document.querySelector("#api-url");
const apiKeyInput = document.querySelector("#api-key");
const modelInput = document.querySelector("#model");

const conversation = [];
let lastSelfie = null;

function getSettings() {
  return {
    apiUrl: localStorage.getItem(STORAGE_KEYS.apiUrl) || "",
    apiKey: localStorage.getItem(STORAGE_KEYS.apiKey) || "",
    model: localStorage.getItem(STORAGE_KEYS.model) || "",
  };
}

function setSettings(settings) {
  localStorage.setItem(STORAGE_KEYS.apiUrl, settings.apiUrl);
  localStorage.setItem(STORAGE_KEYS.apiKey, settings.apiKey);
  localStorage.setItem(STORAGE_KEYS.model, settings.model);
  updateStatus();
}

function updateStatus() {
  const settings = getSettings();
  statusElement.textContent = settings.apiUrl
    ? `Connected to ${new URL(settings.apiUrl).host}`
    : "Configure an API endpoint";
}

function openSettings() {
  const settings = getSettings();
  apiUrlInput.value = settings.apiUrl;
  apiKeyInput.value = settings.apiKey;
  modelInput.value = settings.model;
  settingsDialog.showModal();
}

function appendMessage(role, content, options = {}) {
  const element = document.createElement("article");
  element.className = `message ${role}${options.error ? " error" : ""}`;

  const markerMatch = content.match(/\/selfie\s*([1-4])?\s*$/i);
  if (markerMatch) {
    let selfieNumber = Number(markerMatch[1]);
    if (!selfieNumber) {
      selfieNumber = 1 + Math.floor(Math.random() * 4);
    }

    const text = content.replace(markerMatch[0], "").trim();
    if (text) {
      element.append(document.createTextNode(text));
    }

    const selfie = document.createElement("img");
    selfie.className = "selfie";
    selfie.src = `./selfies/${selfieNumber}.png`;
    selfie.alt = `VeVe selfie ${selfieNumber}`;
    selfie.loading = "lazy";
    element.append(selfie);
    lastSelfie = selfieNumber;
  } else {
    element.textContent = content;
  }

  messagesElement.append(element);
  messagesElement.scrollTop = messagesElement.scrollHeight;
  return element;
}

async function sendMessage(event) {
  event.preventDefault();
  const content = input.value.trim();
  if (!content) return;

  const settings = getSettings();
  if (!settings.apiUrl || !settings.model) {
    appendMessage("assistant", "Add an API endpoint and model in Settings before chatting.", { error: true });
    openSettings();
    return;
  }

  conversation.push({ role: "user", content });
  appendMessage("user", content);
  input.value = "";
  input.style.height = "auto";
  sendButton.disabled = true;
  statusElement.textContent = "Thinking...";

  try {
    const response = await fetch(`${settings.apiUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...conversation,
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`API returned ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) throw new Error("The API returned no message");

    conversation.push({ role: "assistant", content: reply });
    appendMessage("assistant", reply);
  } catch (error) {
    appendMessage("assistant", `Could not reach the model: ${error.message}`, { error: true });
  } finally {
    sendButton.disabled = false;
    updateStatus();
  }
}

settingsButton.addEventListener("click", openSettings);
document.querySelector("#close-settings").addEventListener("click", () => settingsDialog.close());

settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setSettings({
    apiUrl: apiUrlInput.value.trim(),
    apiKey: apiKeyInput.value,
    model: modelInput.value.trim(),
  });
  settingsDialog.close();
});

form.addEventListener("submit", sendMessage);

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
});

updateStatus();
