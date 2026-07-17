/**
 * POST /api/feedback - 提交意见反馈
 */
import {
  successResponse,
  errorResponse,
  getRequestBody,
  sanitizeInput,
  containsSensitiveWords,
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
    if (!data || !data.content) {
      return errorResponse("反馈内容不能为空", 400);
    }

    const content = sanitizeInput((data.content || "").trim());
    if (!content) {
      return errorResponse("反馈内容无效", 400);
    }

    if (containsSensitiveWords(content)) {
      return errorResponse("反馈内容包含敏感词", 400);
    }

    const type = sanitizeInput((data.type || "feedback").trim());
    const contact = sanitizeInput((data.contact || "").trim());

    await DB.prepare(
      `INSERT INTO feedback (user_id, type, content, rating, contact)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(userID, type, content, data.rating || null, contact).run();

    return successResponse({ message: "感谢您的反馈！" });
  } catch (err) {
    console.error(`[feedback] ${err.message}`);
    return errorResponse("提交反馈失败", 500);
  }
}
