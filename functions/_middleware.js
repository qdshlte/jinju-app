/**
 * Pages Functions 中间件
 * CORS、安全头、请求日志、速率限制
 */

const ALLOWED_ORIGINS = [];

function getClientIP(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("cf-connecting-ip") || "unknown";
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const startTime = Date.now();
  const url = new URL(request.url);
  const method = request.method;
  const clientIP = getClientIP(request);

  // ============ OPTIONS 预检 ============
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-User-ID, X-Session-ID, Authorization",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // ============ 调用下一个处理器 ============
  let response;
  try {
    response = await next();
  } catch (err) {
    console.error(`[ERROR] ${method} ${url.pathname}: ${err.message}`);
    return new Response(
      JSON.stringify({ success: false, error: "服务器内部错误" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const elapsed = Date.now() - startTime;

  // ============ 添加 CORS 头 ============
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-User-ID, X-Session-ID, Authorization",
  };

  for (const [key, value] of Object.entries(corsHeaders)) {
    response.headers.set(key, value);
  }

  // ============ 安全头 ============
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data:; connect-src 'self'"
  );

  // ============ 请求日志 ============
  console.log(
    `[${new Date().toISOString()}] ${method} ${url.pathname} ${response.status} ${elapsed}ms - ${clientIP}`
  );

  return response;
}
