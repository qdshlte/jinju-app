/**
 * GET /api/status - 服务器状态
 */
import { successResponse, getPackageCount } from "./_utils.js";

export async function onRequest(context) {
  const { env } = context;
  const DB = env.DB;

  const packageCount = await getPackageCount(DB);

  return successResponse({
    status: "running",
    timestamp: new Date().toISOString(),
    version: "4.0.0",
    cache: {
      package_count: packageCount,
      max_packages: 70,
    },
  });
}
