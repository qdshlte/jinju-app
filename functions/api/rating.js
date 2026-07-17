/**
 * POST /api/rating - 提交评分
 */
import {
  successResponse,
  errorResponse,
  getRequestBody,
  sanitizeInput,
  ensureUser,
  getUserID,
  getClientIP,
} from "./_utils.js";

export async function onRequest(context) {
  const { request, env } = context;
  const DB = env.DB;
  const userID = getUserID(request);
  const clientIP = getClientIP(request);

  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  await ensureUser(DB, userID, clientIP);

  try {
    const data = await getRequestBody(request);
    const rating = data?.rating;

    if (!rating || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return errorResponse("评分无效（1-5 星）", 400);
    }

    const comment = sanitizeInput((data?.comment || "").trim()).slice(0, 200);

    await DB.prepare(
      `INSERT OR REPLACE INTO ratings (user_id, rating, comment)
       VALUES (?, ?, ?)`
    ).bind(userID, rating, comment).run();

    return successResponse({ message: `感谢您的 ${rating} 星评价！` });
  } catch (err) {
    console.error(`[rating] ${err.message}`);
    return errorResponse("提交评分失败", 500);
  }
}
