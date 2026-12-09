import { loadState, saveState, createChat, createId } from "./store.js";
import { compressImage } from "./image.js";
import { mountTranscript } from "./transcript.js";
import { renderHistory } from "./history.js";
import { streamChat, streamMode } from "./client.js";

const historyEl = document.querySelector("#history");
const titleEl = document.querySelector("#chat-title");
const modeEl = document.querySelector("#mode");
const transcriptEl = document.querySelector("#transcript");
const form = document.querySelector("#composer");
const draft = document.querySelector("#draft");
const sendBtn = document.querySelector("#send");
const pickBtn = document.querySelector("#pick-image");
const imageInput = document.querySelector("#image-input");
const preview = document.querySelector("#preview");
const previewImg = document.querySelector("#preview-img");
const previewRemove = document.querySelector("#preview-remove");
const notice = document.querySelector("#notice");

const transcript = mountTranscript(transcriptEl);
const state = loadState();
let pendingImage = "";
let busy = false;
let run = null;
let generation = 0;

modeEl.textContent = streamMode() === "service" ? "服务流式输出" : "本地流式演示";

function active() {
  return state.chats.find((chat) => chat.id === state.activeId) || state.chats[0];
}

function persist() {
  try {
    saveState(state);
  } catch {
    showNotice("本地空间已满，刷新后可能保留不住刚才的图片或记录。");
  }
}

function showNotice(text) {
  notice.hidden = !text;
  notice.textContent = text || "";
}

function paint() {
  const chat = active();
  titleEl.textContent = chat.title || "新的对话";
  renderHistory(historyEl, state.chats, chat.id);
  transcript.renderAll(chat.messages);
}

function syncSend() {
  sendBtn.disabled = busy || !(draft.value.trim() || pendingImage);
  sendBtn.setAttribute("aria-label", busy ? "回复中" : "发送");
  pickBtn.disabled = busy;
}

function fitDraft() {
  draft.style.height = "auto";
  draft.style.height = `${Math.min(draft.scrollHeight, 140)}px`;
}

function setPreview(dataUrl) {
  pendingImage = dataUrl || "";
  preview.hidden = !pendingImage;
  previewImg.src = pendingImage;
  syncSend();
}

function stopRun() {
  generation += 1;
  run?.abort();
  run = null;
  busy = false;
  transcriptEl.setAttribute("aria-busy", "false");
  syncSend();
}

function openChat(id) {
  if (id === state.activeId) return;
  stopRun();
  state.activeId = id;
  persist();
  paint();
  showNotice("");
}

function createAndOpen() {
  const chat = active();
  if (chat && chat.messages.length === 0 && !run) {
    draft.focus();
    return;
  }
  const next = createChat();
  state.chats.unshift(next);
  openChat(next.id);
}

function removeChat(id) {
  if (!window.confirm("删除这条聊天记录？")) return;
  if (state.activeId === id) stopRun();
  state.chats = state.chats.filter((chat) => chat.id !== id);
  if (!state.chats.length) state.chats.push(createChat());
  if (!state.chats.some((chat) => chat.id === state.activeId)) state.activeId = state.chats[0].id;
  persist();
  paint();
}

async function onPickImage(file) {
  showNotice("");
  if (!file.type.startsWith("image/")) {
    showNotice("请上传图片文件。");
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showNotice("图片请小于 8MB。");
    return;
  }
  try {
    setPreview(await compressImage(file));
  } catch (error) {
    setPreview("");
    showNotice(error.message || "图片读取失败。");
  }
}

async function send() {
  const text = draft.value.trim();
  const image = pendingImage;
  if (busy || (!text && !image)) return;

  const chat = active();
  const chatId = chat.id;
  const ticket = ++generation;
  showNotice("");
  draft.value = "";
  fitDraft();
  setPreview("");

  if (chat.title === "新的对话") chat.title = (text || "食材图片").slice(0, 18);
  chat.updatedAt = Date.now();
  chat.messages.push({ id: createId(), role: "user", text, image: image || undefined });
  persist();
  paint();

  const controller = new AbortController();
  run = controller;
  busy = true;
  syncSend();
  transcriptEl.setAttribute("aria-busy", "true");

  let current = null;
  try {
    for await (const chunk of streamChat({ text, image, signal: controller.signal })) {
      if (ticket !== generation || active().id !== chatId) {
        current?.handle.finish();
        persist();
        return;
      }
      if (!current || chunk.breakBefore || current.role !== chunk.role) {
        current?.handle.finish();
        const msg = { id: createId(), role: chunk.role, text: "" };
        chat.messages.push(msg);
        current = { role: chunk.role, msg, handle: transcript.open(chunk.role) };
      }
      current.msg.text += chunk.text;
      current.handle.append(chunk.text);
    }
    current?.handle.finish();
    chat.updatedAt = Date.now();
    persist();
    renderHistory(historyEl, state.chats, state.activeId);
  } catch (error) {
    current?.handle.finish();
    persist();
    if (ticket !== generation || error?.name === "AbortError") return;
    showNotice(error?.message || "回复失败，请再试一次。");
  } finally {
    if (ticket === generation) {
      run = null;
      busy = false;
      transcriptEl.setAttribute("aria-busy", "false");
      syncSend();
    }
  }
}

document.querySelector("#new-chat").addEventListener("click", createAndOpen);
historyEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "delete") removeChat(button.dataset.id);
  else openChat(button.dataset.id);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  send();
});
draft.addEventListener("input", () => {
  fitDraft();
  syncSend();
});
draft.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    form.requestSubmit();
  }
});
pickBtn.addEventListener("click", () => imageInput.click());
imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  imageInput.value = "";
  if (file) onPickImage(file);
});
previewRemove.addEventListener("click", () => {
  setPreview("");
  showNotice("");
});

paint();
syncSend();
draft.focus();
