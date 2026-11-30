import { adminJson, adminFailure } from "@/lib/admin-auth";
import { requireNotificationCron, processAllNotifications } from "@/lib/order-notifications";
export async function POST(request: Request) {
  try {
    requireNotificationCron(request);
    return adminJson(await processAllNotifications());
  } catch (error) { return adminFailure(error); }
}
