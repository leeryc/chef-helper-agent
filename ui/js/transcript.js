const LABELS = { user: "我", assistant: "私厨", tool: "工具" };

function build(role, text, image, streaming) {
  const article = document.createElement("article");
  article.className = `msg msg-${role}`;
  article.dataset.role = role;

  const col = document.createElement("div");
  col.className = "msg-col";

  const label = document.createElement("span");
  label.className = "msg-label";
  label.textContent = LABELS[role] || "私厨";

  const bubble = document.createElement("div");
  bubble.className = "bubble" + (streaming ? " is-streaming" : "");

  if (image) {
    const photo = document.createElement("img");
    photo.className = "msg-photo";
    photo.alt = "上传的食材图片";
    photo.src = image;
    bubble.append(photo);
  }

  const body = document.createElement("p");
  body.className = "bubble-text";
  body.textContent = text || "";
  if (!text) body.hidden = true;
  bubble.append(body);
  col.append(label, bubble);
  article.append(col);
  return article;
}

export function mountTranscript(root) {
  function nearBottom() {
    return root.scrollHeight - root.scrollTop - root.clientHeight < 96;
  }

  function stick(force) {
    if (force || nearBottom()) root.scrollTop = root.scrollHeight;
  }

  function welcome() {
    const wrap = document.createElement("div");
    wrap.className = "welcome";
    const title = document.createElement("h3");
    title.textContent = "今天冰箱里有什么？";
    const text = document.createElement("p");
    text.textContent = "发一段食材，或上传一张照片。我会调用菜谱搜索，再安排午餐和晚餐。";
    wrap.append(title, text);
    root.replaceChildren(wrap);
  }

  function renderAll(messages) {
    if (!messages.length) {
      welcome();
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const message of messages) {
      fragment.append(build(message.role, message.text, message.image, false));
    }
    root.replaceChildren(fragment);
    stick(true);
  }

  function open(role) {
    root.querySelector(".welcome")?.remove();
    const node = build(role, "", null, true);
    const body = node.querySelector(".bubble-text");
    root.append(node);
    stick(true);
    return {
      append(text) {
        const follow = nearBottom();
        if (body.hidden) body.hidden = false;
        body.textContent += text;
        if (follow) root.scrollTop = root.scrollHeight;
      },
      finish() {
        node.querySelector(".bubble")?.classList.remove("is-streaming");
      },
    };
  }

  return { renderAll, open };
}
