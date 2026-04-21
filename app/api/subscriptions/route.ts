import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

function calculateMRR(subscription: Stripe.Subscription): number {
  return subscription.items.data.reduce((total, item) => {
    const price = item.price;
    const amount = (price.unit_amount ?? 0) * (item.quantity ?? 1);
    switch (price.recurring?.interval) {
      case 'year':  return total + amount / 12;
      case 'week':  return total + amount * 4.33;
      case 'day':   return total + amount * 30;
      default:      return total + amount;
    }
  }, 0) / 100;
}

function calculateRiskScore(failedPayments: number, createdTimestamp: number): number {
  const daysSinceCreated = (Date.now() / 1000 - createdTimestamp) / 86400;
  const failedScore  = Math.min(70, failedPayments * 25);
  const recencyScore = daysSinceCreated < 30 ? 20 : daysSinceCreated < 90 ? 10 : 0;
  return Math.min(100, failedScore + recencyScore);
}

export async function GET() {
  try {
    const subscriptions = await stripe.subscriptions.list({
      status: 'active',
      expand: ['data.customer'],
      limit: 100,
    });

    const rows = await Promise.all(
      subscriptions.data.map(async (sub) => {
        const customer = sub.customer as Stripe.Customer;

        const charges = await stripe.charges.list({
          customer: customer.id,
          limit: 100,
        });
        const failedPayments = charges.data.filter((c) => c.status === 'failed').length;

        return {
          id: customer.id,
          subscriptionId: sub.id,
          name: customer.name || customer.email || 'Inconnu',
          email: customer.email ?? '',
          mrr: calculateMRR(sub),
          currency: sub.items.data[0]?.price.currency ?? 'eur',
          createdAt: customer.created,
          failedPayments,
          riskScore: calculateRiskScore(failedPayments, customer.created),
        };
      })
    );

    rows.sort((a, b) => b.riskScore - a.riskScore);
    return NextResponse.json(rows);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
