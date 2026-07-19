/**
 * 兜底路由
 * - API 路径 → JSON 404
 * - 其他路径 → 尝试提供静态文件（SPA fallback）
 */

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // API 路径返回 JSON 404
  if (url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ success: false, error: "接口不存在" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  // SPA fallback: 提供 index.html（支持客户端路由）
  try {
    const asset = await env.ASSETS.fetch(new Request(
      new URL("/index.html", url),
      request
    ));
    if (asset.status === 200 || asset.status === 304) {
      return asset;
    }
  } catch {
    // fallback to 404
  }

  return new Response("Not Found", { status: 404 });
}
