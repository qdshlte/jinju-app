/**
 * POST /api/phrases/refresh
 * 请求刷新金句（直接调用 AI，非队列简化版）
 * Cloudflare Workers 不支持长线程队列，此处改为直接调用
 */
import {
  successResponse,
  errorResponse,
  getRequestBody,
  fetchPhrasesFromAI,
  addPackage,
  getRandomPackage,
  getPackageCount,
  ensureUser,
  getUserID,
  sanitizeInput,
} from "../_utils.js";

const DAILY_REFRESH_LIMIT = 3;
const MAX_PACKAGES = 70;

export async function onRequest(context) {
  try {
    const { request, env } = context;
    const DB = env.DB;
    const userID = getUserID(request);

    await ensureUser(DB, userID);

    // 检查每日刷新次数
    const today = new Date().toISOString().slice(0, 10);

    const row = await DB.prepare(
      `SELECT refresh_count FROM daily_refresh WHERE user_id = ? AND refresh_date = ?`
    ).bind(userID, today).first();

    const currentCount = row?.refresh_count || 0;
    if (currentCount >= DAILY_REFRESH_LIMIT) {
      return errorResponse("今日刷新次数已达上限", 429);
    }

    // 先尝试从已有缓存获取
    const count = await getPackageCount(DB);
    if (count >= MAX_PACKAGES) {
      const cached = await getRandomPackage(DB);
      if (cached) {
        // 记录刷新次数
        await DB.prepare(
          `INSERT INTO daily_refresh (user_id, refresh_date, refresh_count) VALUES (?, ?, 1)
           ON CONFLICT(user_id, refresh_date) DO UPDATE SET refresh_count = refresh_count + 1`
        ).bind(userID, today).run();

        return successResponse({
          data: cached,
          source: "cache_random",
          message: "从缓存获取随机金句",
        });
      }
    }

    // 调用 AI
    const aiResult = await fetchPhrasesFromAI(env);
    if (aiResult && aiResult.success) {
      await addPackage(DB, aiResult.data);

      // 记录刷新次数
      await DB.prepare(
        `INSERT INTO daily_refresh (user_id, refresh_date, refresh_count) VALUES (?, ?, 1)
         ON CONFLICT(user_id, refresh_date) DO UPDATE SET refresh_count = refresh_count + 1`
      ).bind(userID, today).run();

      return successResponse(aiResult);
    }

    return errorResponse("AI 服务暂时不可用，请稍后再试", 504);
  } catch (err) {
    console.error(`[phrases/refresh] ${err.message}`);
    return errorResponse("刷新失败，请稍后重试", 500);
  }
}
