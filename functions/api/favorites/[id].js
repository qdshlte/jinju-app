/**
 * DELETE /api/favorites/:id - 删除收藏
 */
import { successResponse, errorResponse, getUserID, ensureUser, getClientIP } from "../_utils.js";

export async function onRequest(context) {
  const { request, env, params } = context;
  const DB = env.DB;
  const userID = getUserID(request);
  const clientIP = getClientIP(request);

  if (request.method !== "DELETE") {
    return errorResponse("Method not allowed", 405);
  }

  await ensureUser(DB, userID, clientIP);

  const favoriteId = parseInt(params.id, 10);
  if (isNaN(favoriteId)) {
    return errorResponse("无效的收藏 ID", 400);
  }

  try {
    const result = await DB.prepare(
      `DELETE FROM favorites WHERE id = ? AND user_id = ?`
    ).bind(favoriteId, userID).run();

    if (result.meta?.changes === 0) {
      return errorResponse("收藏不存在", 404);
    }

    return successResponse({ message: "已取消收藏" });
  } catch (err) {
    console.error(`[favorites/DELETE] ${err.message}`);
    return errorResponse("删除收藏失败", 500);
  }
}
