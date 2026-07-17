/**
 * 工具函数
 */

export function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

export function isOnline() {
  return navigator.onLine;
}

export function formatDate(date) {
  return date.toLocaleDateString("zh-CN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function getHeaders() {
  const headers = {
    "Content-Type": "application/json",
    "X-User-ID": localStorage.getItem("jinju_user_id") || `anonymous_${Date.now()}`,
    "X-Client-Version": "4.0.0",
  };
  const sessionId = localStorage.getItem("jinju_session_id");
  if (sessionId) headers["X-Session-ID"] = sessionId;
  return headers;
}

export function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}
