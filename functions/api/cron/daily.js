/**
 * 每日 Cron 触发器（每日 6 点）
 * 清理过期缓存和日志，预缓存金句
 */

async function cleanupExpired(DB) {
  // 清理过期缓存包
  await DB.prepare(
    `DELETE FROM phrase_packages WHERE expires_at <= datetime('now')`
  ).run();

  // 清理过期会话（7天）
  await DB.prepare(
    `DELETE FROM sessions WHERE expires_at < datetime('now', '-7 days')`
  ).run();

  // 清理旧刷新记录（保留7天）
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await DB.prepare(
    `DELETE FROM daily_refresh WHERE refresh_date < ?`
  ).bind(cutoff).run();
}

async function preloadCache(DB, env) {
  // 如果缓存不足，主动获取
  const { count } = await DB.prepare(
    `SELECT COUNT(*) as count FROM phrase_packages WHERE expires_at > datetime('now')`
  ).first();

  if (count < 5) {
    const { fetchPhrasesFromAI } = await import("../_utils.js");
    const result = await fetchPhrasesFromAI(env);
    if (result && result.success) {
      const { addPackage } = await import("../_utils.js");
      await addPackage(DB, result.data);
    }
  }
}

export async function onRequest(context) {
  const { env } = context;
  const DB = env.DB;

  try {
    await cleanupExpired(DB);
    await preloadCache(DB, env);

    // 更新系统配置
    await DB.prepare(
      `INSERT OR REPLACE INTO system_config (key, value, updated_at)
       VALUES ('last_daily_cron', datetime('now'), datetime('now'))`
    ).run();

    return new Response(
      JSON.stringify({ success: true, message: "Daily cron executed" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(`[cron/daily] ${err.message}`);
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
