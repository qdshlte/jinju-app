/**
 * GET /api/phrases/daily
 * 获取每日金句（缓存 → AI → 备用）
 */
import {
  successResponse,
  errorResponse,
  fetchPhrases,
  ensureUser,
  getUserID,
  getClientIP,
} from "../_utils.js";

export async function onRequest(context) {
  try {
    const { request, env } = context;
    const DB = env.DB;
    const userID = getUserID(request);
    const clientIP = getClientIP(request);

    await ensureUser(DB, userID, clientIP);

    const result = await fetchPhrases(env, DB);

    return successResponse(result);
  } catch (err) {
    console.error(`[phrases/daily] ${err.message}`);
    return errorResponse("获取金句失败", 500);
  }
}
