import "server-only";
import { recordWebhook, markPaid, getOrderByRazorpayId } from "./orders.ts";
import { paymentConfig } from "./payment-config.ts";
import { fetchRazorpayPayment, validHmac } from "./razorpay.ts";
import { BodyTooLargeError, readBoundedBody } from "./request-body.ts";

const headers = { "Cache-Control": "no-store" };
const dependencies = { paymentConfig, recordWebhook, markPaid, getOrderByRazorpayId, fetchRazorpayPayment };

export function createRazorpayWebhookHandler(deps = dependencies) {
  return async function POST(request: Request) {
    const config = deps.paymentConfig();
    // paymentConfig already requires the selected durable store for live mode.
    // D1 does not use DATABASE_URL; requiring it here would drop valid webhooks.
    if (!config.enabled || config.mode !== "live" || !config.webhookSecret) {
      return new Response(null, { status: 404, headers });
    }
    let raw: Uint8Array;
    try {
      raw = await readBoundedBody(request, 256 * 1024);
    } catch (error) {
      return Response.json({ error: error instanceof BodyTooLargeError ? "Webhook is too large" : "Invalid webhook body" },
        { status: error instanceof BodyTooLargeError ? 413 : 400, headers });
    }
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    if (!validHmac(raw, signature, config.webhookSecret)) return Response.json({ error: "Invalid signature" }, { status: 400, headers });
    const eventId = request.headers.get("x-razorpay-event-id");
    if (!eventId) return Response.json({ error: "Missing event id" }, { status: 400, headers });
    try {
      const payload = JSON.parse(new TextDecoder().decode(raw)) as { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } } } };
      const payment = payload.payload?.payment?.entity;
      const order = payment?.order_id ? await deps.getOrderByRazorpayId(payment.order_id) : null;
      if (payload.event === "payment.captured" && payment?.id && order?.id) {
        const verified = await deps.fetchRazorpayPayment(config, payment.id);
        if (verified.id !== payment.id || verified.status !== "captured" || verified.order_id !== order.razorpayOrderId ||
          verified.amount !== order.amountPaise || verified.currency !== order.currency) {
          return Response.json({ error: "Payment does not match order" }, { status: 400, headers });
        }
        if (!await deps.markPaid(order.id, verified.id)) return Response.json({ error: "Order could not be confirmed" }, { status: 409, headers });
      }
      // Record only after processing succeeds; transient errors must be retryable.
      // markPaid and its notification insertion are transactionally idempotent.
      await deps.recordWebhook(eventId, order?.id ?? null, payload.event ?? "unknown", payload);
      return Response.json({ received: true }, { headers });
    } catch (error) {
      return Response.json({ error: error instanceof SyntaxError ? "Invalid webhook" : "Webhook processing failed" },
        { status: error instanceof SyntaxError ? 400 : 500, headers });
    }
  };
}
