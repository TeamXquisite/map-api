const express = require('express');
const Stripe = require('stripe');
const db = require('../config/db');

// Initialize Stripe with a placeholder key (we will add the real one to your .env later)
const stripe = Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
const router = express.Router();

// --- 1. GENERATE CHECKOUT SESSION ---
router.post('/create-checkout-session', async (req, res) => {
  const { userId, tier } = req.body || {};

  if (!userId || !tier) {
    return res.status(400).json({ error: 'Missing userId or tier in JSON body' });
  }

  try {
    // Determine the price based on the tier
    let priceId = '';
    if (tier === 'elite') {
      priceId = process.env.STRIPE_ELITE_PRICE_ID || 'price_placeholder_elite';
    } else if (tier === 'plus') {
      priceId = process.env.STRIPE_PLUS_PRICE_ID || 'price_placeholder_plus';
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      // Pass the user's database ID to Stripe so we know who paid when the webhook fires
      client_reference_id: userId,
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}?checkout=success`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}?checkout=canceled`,
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('Stripe Checkout Error:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// --- 2. LISTEN FOR SUCCESSFUL PAYMENTS (WEBHOOK) ---
// Registered in server.js with express.raw() — Stripe signature verification needs the raw body.
async function stripeWebhook(req, res) {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || 'whsec_placeholder'
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.client_reference_id;
    const stripeCustomerId = session.customer;

    try {
      await db.query(
        `UPDATE users SET membership_tier = 'elite', stripe_customer_id = $1 WHERE id = $2`,
        [stripeCustomerId, userId]
      );
      console.log(`✅ User ${userId} upgraded to ELITE tier!`);
    } catch (dbErr) {
      console.error('Database Error during webhook:', dbErr);
    }
  }

  res.json({ received: true });
}

module.exports = { router, stripeWebhook };