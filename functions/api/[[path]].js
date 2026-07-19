/**
 * API 兜底路由
 * 处理 /api/* 下未匹配的具体路由
 */

export async function onRequest() {
  return new Response(
    JSON.stringify({ success: false, error: "接口不存在" }),
    { status: 404, headers: { "Content-Type": "application/json" } }
  );
}
