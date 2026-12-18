import { accounts } from "./_lib/accounts.js";
import { customerEmail, planForPrice, readRawBody } from "./_lib/paddle.js";
import { createWebhookHandler } from "./_lib/webhookHandler.js";

export const config = { api: { bodyParser: false } };

export default createWebhookHandler({
  secret: () => {
    const secret = process.env.PADDLE_WEBHOOK_SECRET;
    if (!secret) throw new Error("PADDLE_WEBHOOK_SECRET is not set.");
    return secret;
  },
  accounts,
  planForPrice: (priceId) => planForPrice(priceId),
  customerEmail,
  readRawBody,
  now: () => Date.now(),
});
