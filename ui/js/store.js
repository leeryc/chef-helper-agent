const KEY = "private-kitchen.chats.v1";

export function createId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createChat() {
  return {
    id: createId(),
    title: "新的对话",
    updatedAt: Date.now(),
    messages: [],
  };
}

function normalizeMessage(message) {
  if (!message || typeof message.text !== "string") return null;
  if (message.role !== "user" && message.role !== "assistant" && message.role !== "tool") return null;
  const next = { id: String(message.id || createId()), role: message.role, text: message.text };
  if (typeof message.image === "string" && message.image) next.image = message.image;
  return next;
}

function normalizeChat(chat) {
  if (!chat || typeof chat.id !== "string" || !Array.isArray(chat.messages)) return null;
  return {
    id: chat.id,
    title: typeof chat.title === "string" && chat.title ? chat.title : "新的对话",
    updatedAt: Number(chat.updatedAt) || Date.now(),
    messages: chat.messages.map(normalizeMessage).filter(Boolean),
  };
}

export function loadState() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    raw = null;
  }
  const chats = Array.isArray(raw?.chats) ? raw.chats.map(normalizeChat).filter(Boolean) : [];
  if (!chats.length) chats.push(createChat());
  const activeId = chats.some((chat) => chat.id === raw?.activeId) ? raw.activeId : chats[0].id;
  return { activeId, chats };
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
