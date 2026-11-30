// Custom OpenNext entry point: the scheduled event uses the same request context
// and runtime secrets as HTTP requests, without making a public network request.
import worker from "./.open-next/worker.js";
import { boundWorkerRequest } from "./src/lib/worker-request.ts";
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

export default {
  async fetch(request, env, ctx) {
    const bounded = await boundWorkerRequest(request);
    return bounded instanceof Response ? bounded : worker.fetch(bounded, env, ctx);
  },
  async scheduled(_controller, env, ctx) {
    // No setup = no delivery attempts and no payment side effects.
    if (!env.NOTIFICATION_CRON_SECRET) return;
    const ownerReady = env.RESEND_API_KEY && env.SELLER_ORDER_EMAIL && env.SELLER_ORDER_FROM_EMAIL;
    const customerReady = env.BREVO_API_KEY && env.BREVO_FROM_EMAIL && env.BREVO_FROM_NAME && env.BREVO_ORDER_TEMPLATE_ID;
    if (!ownerReady && !customerReady) return;
    const response = await worker.fetch(new Request("https://asaliyarkaiangadi.in/api/internal/notifications", {
      method: "POST", headers: { Authorization: `Bearer ${env.NOTIFICATION_CRON_SECRET}` },
    }), env, ctx);
    if (!response.ok) throw new Error(`Notification processor failed (${response.status})`);
  },
};
