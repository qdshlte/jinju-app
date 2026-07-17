/**
 * API 客户端
 */
import { getHeaders } from "../utils/helpers.js";

const API_BASE = "";

async function request(url, options = {}) {
  const resp = await fetch(`${API_BASE}${url}`, {
    headers: getHeaders(),
    ...options,
  });
  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data;
}

/**
 * 获取每日金句
 */
export async function fetchDailyPhrases() {
  return request("/api/phrases/daily");
}

/**
 * 刷新金句
 */
export async function refreshPhrases() {
  return request("/api/phrases/refresh", { method: "POST" });
}

/**
 * 获取收藏列表
 */
export async function fetchFavorites() {
  return request("/api/favorites");
}

/**
 * 添加收藏
 */
export async function addFavorite(phraseData) {
  return request("/api/favorites", {
    method: "POST",
    body: JSON.stringify(phraseData),
  });
}

/**
 * 删除收藏
 */
export async function removeFavorite(id) {
  return request(`/api/favorites/${id}`, { method: "DELETE" });
}

/**
 * 提交反馈
 */
export async function submitFeedback(data) {
  return request("/api/feedback", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/**
 * 提交评分
 */
export async function submitRating(data) {
  return request("/api/rating", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/**
 * 获取服务器状态
 */
export async function fetchStatus() {
  return request("/api/status");
}
