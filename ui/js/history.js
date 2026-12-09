export function renderHistory(list, chats, activeId) {
  const sorted = [...chats].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const fragment = document.createDocumentFragment();
  for (const chat of sorted) {
    const item = document.createElement("li");
    item.className = "history-item" + (chat.id === activeId ? " is-active" : "");

    const open = document.createElement("button");
    open.type = "button";
    open.className = "history-open";
    open.dataset.action = "open";
    open.dataset.id = chat.id;
    open.textContent = chat.title || "新的对话";
    if (chat.updatedAt) open.title = new Date(chat.updatedAt).toLocaleString();

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "history-delete";
    remove.dataset.action = "delete";
    remove.dataset.id = chat.id;
    remove.textContent = "删除";
    remove.setAttribute("aria-label", `删除${open.textContent}`);

    item.append(open, remove);
    fragment.append(item);
  }
  list.replaceChildren(fragment);
}
