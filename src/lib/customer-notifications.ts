import "server-only";
import { withDatabase } from "./orders.ts";
import { usesD1, cloudflareDatabase } from "./cloudflare-db.ts";
import { AdminError } from "./admin-auth.ts";
import { buildCustomerAcknowledgement, customerEmailConfig, sendCustomerAcknowledgement, type CustomerDelivery } from "./customer-acknowledgement.ts";

export const CUSTOMER_ACK_KIND = "customer_order_paid";
// Brevo deduplicates for 30 minutes. Leave a five-minute safety margin and never
// restart this clock after an ambiguous outcome or an expired processing lease.
export const CUSTOMER_ACK_WINDOW_MS = 25 * 60 * 1000;
const nowSql = `strftime('%Y-%m-%dT%H:%M:%fZ','now')`;
const cutoffSql = `strftime('%Y-%m-%dT%H:%M:%fZ','now','-25 minutes')`;
const reviewMessage = "Delivery could not be reconciled within the safe retry window. Check Brevo before resending.";
export type AcknowledgementJob = { id: string; leaseId: string; attempts: number; firstAttemptAt: string; delivery: CustomerDelivery };
type Config = NonNullable<ReturnType<typeof customerEmailConfig>>;
type SavedRow = { id: string; receipt: string; status: string; orderKind: string; currency: string; amountPaise: number; createdAt: string | Date; customer: unknown; items: unknown; pricing: unknown };

function snapshot(row: SavedRow, sqlite: boolean) {
  const parse = (value: unknown) => sqlite && typeof value === "string" ? JSON.parse(value) : value;
  return { ...row, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
    customer: parse(row.customer), items: parse(row.items), pricing: parse(row.pricing) };
}
export function acknowledgementRetryAllowed(firstAttemptAt: string, now = Date.now()) {
  const first = Date.parse(firstAttemptAt);
  return Number.isFinite(first) && first <= now && now - first < CUSTOMER_ACK_WINDOW_MS;
}

export async function claimAcknowledgement(config: Config, db = usesD1() ? cloudflareDatabase() : null): Promise<AcknowledgementJob | null> {
  if (db) {
    const leaseId = crypto.randomUUID();
    const result = await db.batch([
      db.prepare(`UPDATE asal_notification_outbox SET status='needs_review',lease_id=NULL,lease_until=NULL,last_error=?
        WHERE kind='customer_order_paid' AND status IN ('pending','retry','processing','failed')
        AND first_attempt_at<${cutoffSql} AND (lease_until IS NULL OR lease_until<${nowSql})`).bind(reviewMessage),
      db.prepare(`UPDATE asal_notification_outbox SET status='failed',lease_id=NULL,lease_until=NULL,
        last_error='Delivery attempts exhausted. Check Brevo before resending.'
        WHERE kind='customer_order_paid' AND status='processing' AND lease_until<${nowSql} AND attempts>=6`),
      db.prepare(`UPDATE asal_notification_outbox SET status='processing',attempts=attempts+1,lease_id=?,
        lease_until=strftime('%Y-%m-%dT%H:%M:%fZ','now','+2 minutes'),first_attempt_at=coalesce(first_attempt_at,${nowSql})
        WHERE id=(SELECT n.id FROM asal_notification_outbox n JOIN asal_orders o ON o.id=n.order_id
          WHERE n.kind='customer_order_paid' AND o.status='paid' AND o.order_kind='standard' AND n.attempts<6
          AND ((n.status IN ('pending','retry') AND n.next_attempt_at<=${nowSql}) OR (n.status='processing' AND n.lease_until<${nowSql}))
          AND (n.first_attempt_at IS NULL OR n.first_attempt_at>=${cutoffSql}) ORDER BY n.created_at,n.id LIMIT 1)
        RETURNING id,order_id AS orderId,attempts,first_attempt_at AS firstAttemptAt,delivery`).bind(leaseId),
    ]);
    const row = result[2]?.results[0];
    if (!row) return null;
    // Database failures retain the processing lease for expiry/recovery. Only
    // deterministic saved-data failures belong in the quarantine catch below.
    const saved = await db.prepare(`SELECT id,receipt,status,order_kind AS orderKind,currency,amount_paise AS amountPaise,
      created_at AS createdAt,customer,items,pricing FROM asal_orders WHERE id=? AND status='paid' AND order_kind='standard'`)
      .bind(row.orderId).first<SavedRow>();
    let delivery: CustomerDelivery;
    let serializedDelivery: string;
    try {
      if (!saved) throw new Error("Saved paid order unavailable");
      delivery = row.delivery != null ? JSON.parse(String(row.delivery)) as CustomerDelivery : buildCustomerAcknowledgement(snapshot(saved, true), config);
      serializedDelivery = JSON.stringify(delivery);
    } catch {
      await db.prepare(`UPDATE asal_notification_outbox SET status='needs_review',last_error='Saved order email data needs review.',lease_id=NULL,lease_until=NULL
        WHERE id=? AND lease_id=? AND status='processing'`).bind(row.id, leaseId).run();
      return null;
    }
    const frozen = await db.prepare(`UPDATE asal_notification_outbox SET delivery=coalesce(delivery,?)
      WHERE id=? AND lease_id=? AND status='processing' RETURNING id`)
      .bind(serializedDelivery, row.id, leaseId).first();
    if (!frozen) return null;
    return { id: String(row.id), leaseId, attempts: Number(row.attempts), firstAttemptAt: String(row.firstAttemptAt), delivery };
  }
  return withDatabase(async (client) => {
    await client.query("BEGIN");
    try {
      await client.query(`UPDATE asal_notification_outbox SET status='needs_review',lease_id=NULL,lease_until=NULL,last_error=$1
        WHERE kind='customer_order_paid' AND status IN ('pending','retry','processing','failed')
        AND first_attempt_at<now()-interval '25 minutes' AND (lease_until IS NULL OR lease_until<now())`, [reviewMessage]);
      await client.query(`UPDATE asal_notification_outbox SET status='failed',lease_id=NULL,lease_until=NULL,
        last_error='Delivery attempts exhausted. Check Brevo before resending.'
        WHERE kind='customer_order_paid' AND status='processing' AND lease_until<now() AND attempts>=6`);
      const row = (await client.query(`SELECT n.id AS "jobId",n.attempts,n.delivery,n.first_attempt_at AS "firstAttemptAt",
        o.id,o.receipt,o.status,o.order_kind AS "orderKind",o.currency,o.amount_paise AS "amountPaise",
        o.created_at AS "createdAt",o.customer,o.items,o.pricing
        FROM asal_notification_outbox n JOIN asal_orders o ON o.id=n.order_id
        WHERE n.kind='customer_order_paid' AND o.status='paid' AND o.order_kind='standard' AND n.attempts<6
        AND ((n.status IN ('pending','retry') AND n.next_attempt_at<=now()) OR (n.status='processing' AND n.lease_until<now()))
        AND (n.first_attempt_at IS NULL OR n.first_attempt_at>=now()-interval '25 minutes')
        ORDER BY n.created_at,n.id LIMIT 1 FOR UPDATE OF n SKIP LOCKED`)).rows[0];
      if (!row) { await client.query("COMMIT"); return null; }
      let delivery: CustomerDelivery;
      try { delivery = row.delivery ?? buildCustomerAcknowledgement(snapshot(row, false), config); }
      catch {
        await client.query(`UPDATE asal_notification_outbox SET status='needs_review',last_error='Saved order email data needs review.' WHERE id=$1`, [row.jobId]);
        await client.query("COMMIT"); return null;
      }
      const leaseId = crypto.randomUUID();
      const claimed = (await client.query(`UPDATE asal_notification_outbox SET status='processing',attempts=attempts+1,lease_id=$2,
        lease_until=now()+interval '2 minutes',first_attempt_at=coalesce(first_attempt_at,now()),delivery=coalesce(delivery,$3)
        WHERE id=$1 RETURNING first_attempt_at AS "firstAttemptAt"`, [row.jobId, leaseId, delivery])).rows[0];
      await client.query("COMMIT");
      return { id: row.jobId, leaseId, attempts: row.attempts + 1, firstAttemptAt: new Date(claimed.firstAttemptAt).toISOString(), delivery };
    } catch (error) { await client.query("ROLLBACK"); throw error; }
  });
}

async function completeAcknowledgement(job: AcknowledgementJob, error: string | null, providerMessageId?: string) {
  const status = !error ? "sent" : !acknowledgementRetryAllowed(job.firstAttemptAt) ? "needs_review" : job.attempts >= 6 ? "failed" : "retry";
  const message = status === "needs_review" ? reviewMessage : error;
  const delay = Math.min(3600, 60 * 2 ** Math.max(0, job.attempts - 1));
  if (usesD1()) {
    await cloudflareDatabase().prepare(`UPDATE asal_notification_outbox SET status=?1,last_error=?2,provider_message_id=coalesce(?3,provider_message_id),
      sent_at=CASE WHEN ?1='sent' THEN ${nowSql} ELSE sent_at END,next_attempt_at=strftime('%Y-%m-%dT%H:%M:%fZ','now',?4),lease_id=NULL,lease_until=NULL
      WHERE id=?5 AND lease_id=?6 AND status='processing'`).bind(status, message, providerMessageId ?? null, `+${delay} seconds`, job.id, job.leaseId).run();
    return;
  }
  await withDatabase((client) => client.query(`UPDATE asal_notification_outbox SET status=$3,last_error=$4,provider_message_id=coalesce($5,provider_message_id),
    sent_at=CASE WHEN $3='sent' THEN now() ELSE sent_at END,next_attempt_at=now()+($6 * interval '1 second'),lease_id=NULL,lease_until=NULL
    WHERE id=$1 AND lease_id=$2 AND status='processing'`, [job.id, job.leaseId, status, message, providerMessageId ?? null, delay]));
}

const dependencies = { config: customerEmailConfig, claim: claimAcknowledgement, send: sendCustomerAcknowledgement, complete: completeAcknowledgement };
export async function processAcknowledgements(deps = dependencies) {
  const config = deps.config();
  if (!config) throw new AdminError("Customer acknowledgement email is not configured. No customer emails were sent.", 503);
  let processed = 0;
  let accepted = 0;
  for (let i = 0; i < 5; i++) {
    const job = await deps.claim(config);
    if (!job) break;
    // Check immediately before sending, including a resumed lease. Never reset it.
    const outcome = acknowledgementRetryAllowed(job.firstAttemptAt)
      ? await deps.send(job, config.key) : { error: reviewMessage };
    await deps.complete(job, outcome.error, outcome.providerMessageId);
    processed++;
    if (!outcome.error) accepted++;
  }
  return { processed, accepted };
}
