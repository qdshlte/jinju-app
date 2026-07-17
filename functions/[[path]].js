/**
 * 404 兜底路由
 * 处理所有未匹配的 API 请求
 */

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);

  // 只有 API 路径才返回 JSON 404
  if (url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ success: false, error: "接口不存在" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  // 非 API 路径返回空 404（由静态资源处理）
  return new Response("Not Found", { status: 404 });
}
