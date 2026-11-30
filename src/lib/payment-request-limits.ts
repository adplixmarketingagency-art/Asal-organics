import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { cloudflareDatabase, usesD1 } from "./cloudflare-db.ts";
import { withDatabase } from "./orders.ts";

const windowSeconds = 15 * 60;
const ipLimit = 10;
const globalLimit = 100;

function trustedIp(request: Request) {
  // This metadata is supplied by the Worker runtime, not request headers.
  // A CF-Connecting-IP header on a direct Node request is not evidence of trust.
  const { cf } = getCloudflareContext();
  if (!cf || typeof cf.colo !== "string" || !cf.colo) throw new Error("Cloudflare request context is required.");
  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const family = isIP(ip);
  if (!family) throw new Error("Cloudflare client address is required.");
  // Equivalent IPv6 spellings must share a counter. X-Forwarded-For is ignored.
  return family === 6 ? new URL(`http://[${ip}]/`).hostname : ip;
}

function attempts(value: unknown) {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error("Invalid limit counter.");
  return count;
}

/** Shared by both create-order aliases, including provider test-mode orders. */
export async function checkPaymentOrderRequest(request: Request, now = Math.floor(Date.now() / 1000)): Promise<Response | null> {
  const bucket = Math.floor(now / windowSeconds);
  const expires = (bucket + 1) * windowSeconds;
  const headers = { "Cache-Control": "no-store" };
  try {
    const hash = createHash("sha256").update(trustedIp(request)).digest("hex");
    const ipKey = `payment:ip:${hash}:${bucket}`;
    const globalKey = `payment:global:${bucket}`;
    let allowed: boolean;
    if (usesD1()) {
      const db = cloudflareDatabase();
      const results = await db.batch([
        db.prepare("DELETE FROM asal_custom_request_limits WHERE expires_at<=? AND key LIKE 'payment:%'").bind(now),
        db.prepare(`INSERT INTO asal_custom_request_limits(key,attempts,expires_at) VALUES(?,1,?)
          ON CONFLICT(key) DO UPDATE SET attempts=attempts+1 RETURNING attempts`).bind(ipKey, expires),
      ]);
      const ipCount = attempts(results[1]?.results[0]?.attempts);
      allowed = false;
      // Never let an already-blocked IP consume the shared budget.
      if (ipCount <= ipLimit) {
        const global = await db.prepare(`INSERT INTO asal_custom_request_limits(key,attempts,expires_at) VALUES(?,1,?)
          ON CONFLICT(key) DO UPDATE SET attempts=attempts+1 RETURNING attempts`)
          .bind(globalKey, expires).first<{ attempts: number }>();
        allowed = attempts(global?.attempts) <= globalLimit;
      }
    } else {
      allowed = await withDatabase(async (client) => {
        await client.query("BEGIN");
        try {
          await client.query("DELETE FROM asal_custom_request_limits WHERE expires_at<=$1 AND key LIKE 'payment:%'", [now]);
          const count = async (key: string) => attempts((await client.query(`INSERT INTO asal_custom_request_limits(key,attempts,expires_at)
            VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET attempts=asal_custom_request_limits.attempts+1 RETURNING attempts`,
          [key, expires])).rows[0]?.attempts);
          const ipCount = await count(ipKey);
          const admitted = ipCount <= ipLimit && await count(globalKey) <= globalLimit;
          await client.query("COMMIT");
          return admitted;
        } catch (error) { await client.query("ROLLBACK"); throw error; }
      });
    }
    return allowed ? null : Response.json({ error: "Too many payment requests. Please try again later." }, {
      status: 429, headers: { ...headers, "Retry-After": String(Math.max(1, expires - now)) },
    });
  } catch {
    // No in-memory or payment-test-mode bypass; tests inject an explicit stub.
    // Never expose storage errors, raw IPs, or hashed limiter keys.
    return Response.json({ error: "The payment service is unavailable. Please try again shortly." }, { status: 503, headers });
  }
}
