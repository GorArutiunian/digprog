import { sendJson } from "./http.js";
import { verifyPaddleSignature } from "./paddle.js";
import { normalizeEmail } from "./session.js";

const REFUND_EVENTS = new Set(["adjustment.created", "adjustment.updated"]);

/**
 * POST /api/paddle-webhook
 * transaction.completed records the purchase under the account that started checkout.
 * An approved full refund removes access again.
 * Errors answer 500 so Paddle retries; events we deliberately skip answer 200.
 */
export function createWebhookHandler(deps) {
  return async function handler(req, res) {
    if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed." });
    try {
      const raw = await deps.readRawBody(req);
      if (!verifyPaddleSignature(raw, req.headers?.["paddle-signature"], deps.secret(), deps.now())) {
        return sendJson(res, 401, { error: "Invalid signature." });
      }
      const event = JSON.parse(raw);
      const data = event.data || {};

      if (event.event_type === "transaction.completed") {
        const item = data.items?.[0];
        const priceId = item?.price?.id ?? item?.price_id ?? null;
        const plan = deps.planForPrice(priceId);
        if (!plan) {
          console.warn("PADDLE_UNKNOWN_PRICE", priceId, data.id);
          return sendJson(res, 200, { ok: true, ignored: "unknown_price" });
        }

        let user = null;
        const userId = data.custom_data?.user_id;
        if (userId && /^\d+$/.test(String(userId))) user = await deps.accounts.findUserById(String(userId));
        if (!user && data.customer_id) {
          const email = normalizeEmail(await deps.customerEmail(data.customer_id));
          if (email) user = await deps.accounts.findUser(email);
        }
        if (!user) {
          console.error("PADDLE_UNLINKED_PURCHASE", data.id, data.customer_id);
          return sendJson(res, 200, { ok: true, ignored: "no_account" });
        }

        await deps.accounts.recordPurchase({
          userId: user.id,
          transactionId: data.id,
          priceId,
          plan,
          amountTotal: data.details?.totals?.total ?? null,
          currency: data.currency_code ?? null,
        });
        return sendJson(res, 200, { ok: true });
      }

      if (
        REFUND_EVENTS.has(event.event_type) &&
        data.action === "refund" &&
        data.status === "approved" &&
        data.type === "full" &&
        data.transaction_id
      ) {
        await deps.accounts.markRefunded(data.transaction_id);
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 200, { ok: true, ignored: event.event_type ?? "unknown" });
    } catch (err) {
      console.error("PADDLE_WEBHOOK_ERROR", err instanceof Error ? err.message : err);
      return sendJson(res, 500, { error: "Webhook failed." });
    }
  };
}
