/**
 * 流式回复。
 * 默认在页面里逐字演示工具调用和菜谱。
 * 地址栏加上 ?api=http://127.0.0.1:8000/chat 后，改为读取该接口的 SSE：
 * data: {"role":"tool","text":"调用 tavily_search","break":true}
 * data: {"role":"assistant","text":"方案1:"}
 */
const BACKEND_URL = new URLSearchParams(location.search).get("api") || "";

export function streamMode() {
  return BACKEND_URL ? "service" : "demo";
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function normalizeRole(role) {
  if (role === "tool" || role === "tools" || role === "tool_call") return "tool";
  return "assistant";
}

async function* chunks(role, text, signal) {
  const step = role === "tool" ? 4 : 3;
  const wait = role === "tool" ? 24 : 30;
  let first = true;
  for (let i = 0; i < text.length; i += step) {
    await delay(wait, signal);
    yield { role, text: text.slice(i, i + step), breakBefore: first };
    first = false;
  }
}

function demoScript(text, image) {
  const hint = (text || "照片里的食材").trim().slice(0, 40);
  const tools = [];
  if (image) {
    tools.push(`图片识别：正在查看上传的食材照片。\n可用食材：${hint}`);
  }
  tools.push("调用 tavily_search\n关键词：简单易学的500道家常菜");
  tools.push(`已根据「${hint}」筛选家常菜，主食材齐全的优先推荐。`);
  const answer = [
    "方案1:",
    "午餐:番茄炒蛋+土豆烧牛肉",
    "番茄炒蛋：鸡蛋、番茄，健康指数86.",
    "土豆烧牛肉：牛肉、土豆，健康指数90.",
    "晚餐:土豆烧牛肉+清炒西兰花",
    "清炒西兰花：西兰花，健康指数88.",
    "",
    "方案2:",
    "午餐:西兰花炒牛肉+番茄蛋汤",
    "西兰花炒牛肉：牛肉、西兰花，健康指数91.",
    "番茄蛋汤：番茄、鸡蛋，健康指数84.",
    "晚餐:番茄炒蛋+蒜蓉西兰花",
    "番茄炒蛋：鸡蛋、番茄，健康指数86.",
    "蒜蓉西兰花：西兰花、蒜，健康指数89.",
  ].join("\n");
  return { tools, answer };
}

async function* streamFromDemo({ text, image, signal }) {
  const script = demoScript(text, image);
  for (const block of script.tools) yield* chunks("tool", block, signal);
  yield* chunks("assistant", script.answer, signal);
}

async function* streamFromBackend({ text, image, signal }) {
  const response = await fetch(BACKEND_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ text, image: image || null }),
    signal,
  });
  if (!response.ok || !response.body) throw new Error("私厨服务暂时不可用");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const part of parts) {
      const data = part
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n");
      if (!data || data === "[DONE]") continue;
      let event;
      try {
        event = JSON.parse(data);
      } catch {
        throw new Error("回复格式无法识别");
      }
      if (event.type === "error") throw new Error(event.text || "回复失败");
      if (!event.text) continue;
      yield {
        role: normalizeRole(event.role),
        text: String(event.text),
        breakBefore: Boolean(event.break),
      };
    }
  }
}

export async function* streamChat(payload) {
  if (BACKEND_URL) {
    yield* streamFromBackend(payload);
    return;
  }
  yield* streamFromDemo(payload);
}
