/**
 * GET /api/favorites - 获取收藏列表
 * POST /api/favorites - 添加收藏
 */
import {
  successResponse,
  errorResponse,
  getRequestBody,
  sanitizeInput,
  ensureUser,
  getUserID,
  getClientIP,
} from "../_utils.js";

export async function onRequest(context) {
  const { request, env } = context;
  const DB = env.DB;
  const userID = getUserID(request);
  const clientIP = getClientIP(request);

  await ensureUser(DB, userID, clientIP);

  if (request.method === "GET") {
    return handleGetFavorites(DB, userID);
  }

  if (request.method === "POST") {
    return handleAddFavorite(DB, userID, request);
  }

  return errorResponse("Method not allowed", 405);
}

async function handleGetFavorites(DB, userID) {
  try {
    const { results } = await DB.prepare(
      `SELECT id, phrase, source, emotion_coordinates, reason_for_selection, created_at
       FROM favorites WHERE user_id = ? ORDER BY created_at DESC`
    ).bind(userID).all();

    return successResponse({
      data: {
        favorites: results || [],
        total_count: results?.length || 0,
      },
    });
  } catch (err) {
    console.error(`[favorites/GET] ${err.message}`);
    return errorResponse("获取收藏列表失败", 500);
  }
}

async function handleAddFavorite(DB, userID, request) {
  try {
    const data = await getRequestBody(request);
    if (!data || !data.phrase) {
      return errorResponse("金句内容不能为空", 400);
    }

    const phrase = sanitizeInput((data.phrase || "").trim());
    const source = sanitizeInput((data.source || "佚名").trim());
    const emotion = sanitizeInput((data.emotion_coordinates || "").trim());
    const reason = sanitizeInput((data.reason_for_selection || "").trim()).slice(0, 100);

    if (!phrase) {
      return errorResponse("金句内容无效", 400);
    }

    await DB.prepare(
      `INSERT OR IGNORE INTO favorites (user_id, phrase, source, emotion_coordinates, reason_for_selection)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(userID, phrase, source, emotion, reason).run();

    return successResponse({ message: "收藏成功" });
  } catch (err) {
    console.error(`[favorites/POST] ${err.message}`);
    return errorResponse("添加收藏失败", 500);
  }
}
