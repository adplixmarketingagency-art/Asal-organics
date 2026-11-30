import { createRazorpayWebhookHandler } from "../../../../lib/webhook-handlers";

export const runtime = "nodejs";

export const POST = createRazorpayWebhookHandler();
