/**
 * 金句应用 - Pages Functions 共享工具
 */

// 备用金句（AI 不可用时降级）
export const FALLBACK_PHRASES = [
  { phrase: "万物皆有裂痕，那是光照进来的地方。", source: "莱昂纳德·科恩", emotion_coordinates: "治愈-希望-释然", reason_for_selection: "以精妙隐喻传递治愈力。" },
  { phrase: "此情可待成追忆，只是当时已惘然。", source: "李商隐", emotion_coordinates: "遗憾-惘然-追忆", reason_for_selection: "捕捉人类共通的情感心境。" },
  { phrase: "人生如逆旅，我亦是行人。", source: "苏轼", emotion_coordinates: "豁达-超脱", reason_for_selection: "表达人生如旅途的豁达心境。" },
  { phrase: "黑夜给了我黑色的眼睛，我却用它寻找光明。", source: "顾城", emotion_coordinates: "希望-坚韧", reason_for_selection: "在黑暗中寻找光明的勇气。" },
  { phrase: "山重水复疑无路，柳暗花明又一村。", source: "陆游", emotion_coordinates: "希望-惊喜", reason_for_selection: "困境中总有转机的启示。" },
  { phrase: "世界上只有一种真正的英雄主义，那就是认清生活的真相后依然热爱生活。", source: "罗曼·罗兰", emotion_coordinates: "勇气-热爱", reason_for_selection: "在认清真相后依然保持热爱。" },
  { phrase: "愿你出走半生，归来仍是少年。", source: "苏轼", emotion_coordinates: "初心-美好", reason_for_selection: "历经沧桑仍保持纯真之心。" },
  { phrase: "生活不止眼前的苟且，还有诗和远方的田野。", source: "高晓松", emotion_coordinates: "希望-梦想", reason_for_selection: "鼓励人们追求诗意与远方。" },
  { phrase: "我们都是时间的孩子，在岁月的长河里，慢慢学会长大。", source: "余华", emotion_coordinates: "成长-温暖", reason_for_selection: "在时间中感悟生命的成长。" },
  { phrase: "愿你三冬暖，愿你春不寒，愿你天黑有灯，下雨有伞。", source: "佚名", emotion_coordinates: "温暖-祝福", reason_for_selection: "传递最温暖的祝愿。" },
];

export function getFallbackData() {
  return {
    success: true,
    data: {
      resonant_phrases: FALLBACK_PHRASES,
      total_count: FALLBACK_PHRASES.length,
      timestamp: new Date().toISOString(),
      source: "fallback",
    },
  };
}

/**
 * 构造成功响应
 */
export function successResponse(data, status = 200) {
  return new Response(JSON.stringify({ success: true, ...data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * 构造错误响应
 */
export function errorResponse(message, status = 400) {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * 获取请求体 JSON（安全解析）
 */
export async function getRequestBody(request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) return null;
    const text = await request.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/**
 * 获取客户端 IP
 */
export function getClientIP(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("cf-connecting-ip") || "unknown";
}

/**
 * 获取用户 ID（从请求头或生成匿名 ID）
 */
export function getUserID(request) {
  return request.headers.get("x-user-id") || `anonymous_${Date.now()}`;
}

/**
 * 调用 AI 生成金句（超时 3 秒）
 */
export async function fetchPhrasesFromAI(env) {
  const apiKey = env.OPENAI_API_KEY;
  const baseURL = env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = env.AI_MODEL || "gpt-4o-mini";

  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const resp = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: `你是一个金句生成器。请生成10条中文金句，以JSON格式返回。

要求：
1. 每条金句包含4个字段：phrase（金句内容）、source（出处，需注明作者或作品名）、emotion_coordinates（情感标签，用"-"连接2-3个）、reason_for_selection（推荐理由，15-30字）
2. 金句需具备深度与启发性，主题应均衡覆盖人生哲理、情感治愈、励志成长、自我认知等领域
3. 情感标签必须从以下词库中选取：治愈、希望、释然、遗憾、惘然、追忆、豁达、超脱、坚韧、惊喜、宽广、包容、理想、向往、自信、吸引、坚持、初心、宁静、淡泊、感动、温暖、力量、归属、不屈
4. 必须返回严格合法的JSON格式，不包含任何解释、说明或额外文本

返回格式示例：
{"resonant_phrases":[{"phrase":"万物皆有裂痕，那是光照进来的地方。","source":"莱昂纳德·科恩","emotion_coordinates":"治愈-希望-释然","reason_for_selection":"以精妙隐喻传递治愈力。"}]}`,
          },
          { role: "user", content: "生成10条金句" },
        ],
        temperature: 0.7,
        max_tokens: 2048,
      }),
      signal: controller.signal,
    });

    if (!resp.ok) return null;

    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    // 提取 JSON
    const jsonMatch = content.match(/\{[\s\S]*"resonant_phrases"[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    const phrases = parsed.resonant_phrases?.slice(0, 10) || [];

    if (phrases.length === 0) return null;

    const formatted = phrases.map((p, i) => ({
      phrase: (p.phrase || "").trim(),
      source: p.source || "佚名",
      emotion_coordinates: p.emotion_coordinates || "",
      reason_for_selection: (p.reason_for_selection || "").slice(0, 100),
    })).filter((p) => p.phrase);

    if (formatted.length === 0) return null;

    return {
      success: true,
      data: {
        resonant_phrases: formatted,
        total_count: formatted.length,
        timestamp: new Date().toISOString(),
        source: "ai",
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 获取金句（统一入口：缓存 → AI → 备用）
 */
export async function fetchPhrases(env, DB) {
  // 1. 尝试从缓存获取
  const cached = await getRandomPackage(DB);
  if (cached) return { success: true, data: cached, source: "cache" };

  // 2. 调用 AI
  const aiResult = await fetchPhrasesFromAI(env);
  if (aiResult && aiResult.success) {
    // 存入缓存
    await addPackage(DB, aiResult.data);
    return aiResult;
  }

  // 3. 降级到备用数据
  return getFallbackData();
}

/**
 * D1 工具：获取随机缓存包
 */
export async function getRandomPackage(DB) {
  try {
    const row = await DB.prepare(
      `SELECT phrases_json FROM phrase_packages
       WHERE expires_at > datetime('now')
       ORDER BY RANDOM() LIMIT 1`
    ).first();

    if (row) {
      await DB.prepare(
        `UPDATE phrase_packages
         SET used_count = used_count + 1, last_used = datetime('now')
         WHERE id = (SELECT id FROM phrase_packages WHERE expires_at > datetime('now') ORDER BY RANDOM() LIMIT 1)`
      ).run();
      return JSON.parse(row.phrases_json);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * D1 工具：添加缓存包
 */
export async function addPackage(DB, phrasesData) {
  try {
    // 检查数量上限（70）
    const { count } = await DB.prepare(
      `SELECT COUNT(*) as count FROM phrase_packages`
    ).first();
    if (count >= 70) {
      await DB.prepare(
        `DELETE FROM phrase_packages WHERE id = (SELECT id FROM phrase_packages ORDER BY created_at ASC LIMIT 1)`
      ).run();
    }

    await DB.prepare(
      `INSERT INTO phrase_packages (phrases_json, expires_at)
       VALUES (?, datetime('now', '+7 days'))`
    ).bind(JSON.stringify(phrasesData)).run();
    return true;
  } catch {
    return false;
  }
}

/**
 * D1 工具：获取缓存包数量
 */
export async function getPackageCount(DB) {
  try {
    const { count } = await DB.prepare(
      `SELECT COUNT(*) as count FROM phrase_packages WHERE expires_at > datetime('now')`
    ).first();
    return count;
  } catch {
    return 0;
  }
}

/**
 * D1 工具：确保用户存在
 */
export async function ensureUser(DB, userID, clientIP) {
  try {
    const user = await DB.prepare(
      `SELECT 1 FROM users WHERE user_id = ?`
    ).bind(userID).first();

    if (!user) {
      await DB.prepare(
        `INSERT INTO users (user_id, last_login, ip_address) VALUES (?, datetime('now'), ?)`
      ).bind(userID, clientIP).run();
    } else {
      await DB.prepare(
        `UPDATE users SET last_login = datetime('now'), ip_address = ? WHERE user_id = ?`
      ).bind(clientIP, userID).run();
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * 清理用户输入（防 XSS）
 */
export function sanitizeInput(text) {
  if (!text) return text;
  return text.replace(/[<>]/g, "").slice(0, 1000);
}

/**
 * 敏感词过滤
 */
const SENSITIVE_WORDS = [];
export function containsSensitiveWords(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  return SENSITIVE_WORDS.some((w) => lower.includes(w.toLowerCase()));
}
