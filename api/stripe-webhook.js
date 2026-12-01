// ==========================================================================
// VERCEL SERVERLESS API: /api/stripe-webhook
// Verificación criptográfica HMAC-SHA256 de Stripe-Signature + Idempotencia
// Procesa cobros iniciales, renovaciones automáticas, fallos y cancelaciones
// ==========================================================================

const crypto = require('crypto');
const { isWebhookProcessed, markWebhookProcessed, getClients, upsertClient, recordPayment } = require('../lib/db');
const { fulfillPaidCheckout } = require('../lib/activation');
const { getPlanByKey } = require('../lib/plans');
const { sendServerTelegram } = require('./telegram-alert');

function readRawBody(req) {
    return new Promise((resolve, reject) => {
        if (Buffer.isBuffer(req.body)) return resolve(req.body);
        if (typeof req.body === 'string') return resolve(Buffer.from(req.body, 'utf8'));

        const chunks = [];
        req.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        req.on('end', () => {
            if (chunks.length > 0) return resolve(Buffer.concat(chunks));
            if (req.body && typeof req.body === 'object') {
                return resolve(Buffer.from(JSON.stringify(req.body), 'utf8'));
            }
            resolve(Buffer.alloc(0));
        });
        req.on('error', err => reject(err));
    });
}

function verifyStripeSignature(rawBuffer, sigHeader, webhookSecret, toleranceSeconds = 300) {
    if (!sigHeader || !webhookSecret) return false;
    const parts = String(sigHeader).split(',');
    let timestamp = '';
    const signatures = [];

    for (const part of parts) {
        const [k, v] = part.trim().split('=');
        if (k === 't') timestamp = v;
        if (k === 'v1' && v) signatures.push(v);
    }

    if (!timestamp || signatures.length === 0) return false;

    const nowSec = Math.floor(Date.now() / 1000);
    const tsNum = parseInt(timestamp, 10);
    if (isNaN(tsNum) || Math.abs(nowSec - tsNum) > toleranceSeconds) {
        return false;
    }

    const signedPayload = `${timestamp}.${rawBuffer.toString('utf8')}`;
    const expectedHex = crypto
        .createHmac('sha256', webhookSecret)
        .update(signedPayload, 'utf8')
        .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return signatures.some(sig => {
        try {
            const sigBuf = Buffer.from(sig, 'hex');
            return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
        } catch (e) {
            return false;
        }
    });
}

const handler = async (req, res) => {
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
        return res.status(500).json({ error: 'STRIPE_WEBHOOK_SECRET no está configurada en Vercel.' });
    }

    try {
        const rawBody = await readRawBody(req);
        const sigHeader = req.headers['stripe-signature'] || req.headers['Stripe-Signature'];

        if (!verifyStripeSignature(rawBody, sigHeader, webhookSecret)) {
            console.warn('[Stripe Webhook] Firma inválida rechazada.');
            return res.status(400).json({ error: 'Firma de webhook inválida.' });
        }

        const event = JSON.parse(rawBody.toString('utf8'));
        if (!event || !event.id || !event.type) {
            return res.status(400).json({ error: 'Evento malformado.' });
        }

        // Control estricto de idempotencia en base de datos
        if (await isWebhookProcessed(event.id)) {
            return res.status(200).json({ received: true, duplicate: true });
        }

        const obj = (event.data && event.data.object) || {};

        // 1. CHECKOUT COMPLETADO (Suscripción nueva o Pase Boda Única)
        if (event.type === 'checkout.session.completed') {
            if (obj.payment_status === 'paid') {
                const meta = obj.metadata || {};
                const email = (meta.email || obj.customer_email || (obj.customer_details && obj.customer_details.email) || '').trim().toLowerCase();
                if (email) {
                    const folio = obj.payment_intent || obj.subscription || obj.id;
                    await fulfillPaidCheckout({
                        folio,
                        planKey: meta.planKey || 'intermediate',
                        email,
                        agencyName: meta.agencyName || 'Agencia Wedding Planner',
                        plannerName: meta.plannerName || meta.agencyName || 'Wedding Planner',
                        phone: meta.phone || '',
                        stripeCustomerId: obj.customer || '',
                        stripeSubscriptionId: obj.subscription || '',
                        livemode: Boolean(event.livemode),
                        triggerWelcomeEmail: true
                    });
                }
            }
        }

        // 2. RENOVACIÓN AUTOMÁTICA DE SUSCRIPCIÓN (invoice.payment_succeeded)
        else if (event.type === 'invoice.payment_succeeded') {
            // Evitar duplicar el primer cobro que ya procesa checkout.session.completed
            if (obj.billing_reason && obj.billing_reason !== 'subscription_create') {
                const email = (obj.customer_email || '').trim().toLowerCase();
                const clients = await getClients();
                const client = clients.find(c =>
                    (email && (c.email || '').toLowerCase() === email) ||
                    (obj.subscription && c.stripeSubscriptionId === obj.subscription) ||
                    (obj.customer && c.stripeCustomerId === obj.customer)
                );

                if (client) {
                    const subMeta = (obj.subscription_details && obj.subscription_details.metadata) || {};
                    const plan = getPlanByKey(subMeta.planKey || client.planTier || 'intermediate') || getPlanByKey('intermediate');
                    const nextDate = new Date();
                    nextDate.setDate(nextDate.getDate() + (plan.durationDays || 30));
                    const nextDueDateStr = nextDate.toISOString().split('T')[0];

                    await upsertClient({
                        ...client,
                        paymentStatus: 'paid',
                        isSuspended: false,
                        suspensionNotice: '',
                        lastPaymentDate: new Date().toISOString().split('T')[0],
                        nextDueDate: nextDueDateStr,
                        status: 'active'
                    });

                    const paidAmount = obj.amount_paid ? (obj.amount_paid / 100) : plan.amount;
                    await recordPayment({
                        id: obj.payment_intent || obj.id,
                        date: new Date().toISOString(),
                        agencyName: client.agencyName,
                        email: client.email,
                        planTier: plan.key,
                        planName: `Renovación ${plan.name}`,
                        amount: paidAmount,
                        currency: 'MXN',
                        method: 'Renovación Automática Stripe',
                        status: 'succeeded',
                        stripeUrl: event.livemode ? `https://dashboard.stripe.com/invoices/${obj.id}` : `https://dashboard.stripe.com/test/invoices/${obj.id}`
                    });

                    await sendServerTelegram(
                        `🔄 <b>RENOVACIÓN AUTOMÁTICA COBRADA</b>\n` +
                        `• <b>Agencia:</b> ${client.agencyName} (${client.email})\n` +
                        `• <b>Monto:</b> $${paidAmount.toLocaleString('es-MX')} MXN\n` +
                        `• <b>Nueva vigencia:</b> ${nextDueDateStr}`
                    );
                }
            }
        }

        // 3. FALLO DE COBRO RECURRENTE (invoice.payment_failed)
        else if (event.type === 'invoice.payment_failed') {
            const email = (obj.customer_email || '').trim().toLowerCase();
            const clients = await getClients();
            const client = clients.find(c =>
                (email && (c.email || '').toLowerCase() === email) ||
                (obj.subscription && c.stripeSubscriptionId === obj.subscription)
            );
            if (client) {
                await upsertClient({
                    ...client,
                    paymentStatus: 'grace_period',
                    suspensionNotice: 'Cargo automático rechazado por el banco. Actualiza tu método de pago.'
                });
                await sendServerTelegram(
                    `⚠️ <b>FALLO DE COBRO EN STRIPE</b>\n` +
                    `• <b>Agencia:</b> ${client.agencyName} (${client.email})\n` +
                    `• Se activó periodo de gracia mientras reintenta el cobro.`
                );
            }
        }

        // 4. CANCELACIÓN DE SUSCRIPCIÓN (customer.subscription.deleted)
        else if (event.type === 'customer.subscription.deleted') {
            const clients = await getClients();
            const client = clients.find(c =>
                (obj.id && c.stripeSubscriptionId === obj.id) ||
                (obj.customer && c.stripeCustomerId === obj.customer)
            );
            if (client) {
                await upsertClient({
                    ...client,
                    isSuspended: true,
                    paymentStatus: 'overdue',
                    suspensionNotice: `Suscripción cancelada en Stripe el ${new Date().toLocaleDateString('es-MX')}.`
                });
                await sendServerTelegram(
                    `🛑 <b>SUSCRIPCIÓN FINALIZADA EN STRIPE</b>\n` +
                    `• <b>Agencia:</b> ${client.agencyName} (${client.email})`
                );
            }
        }

        await markWebhookProcessed(event.id, event.type);
        return res.status(200).json({ received: true, eventType: event.type });
    } catch (err) {
        console.error('[Stripe Webhook Error]:', err);
        return res.status(500).json({ error: err.message });
    }
};

module.exports = handler;
module.exports.config = {
    api: {
        bodyParser: false
    }
};
module.exports.verifyStripeSignature = verifyStripeSignature;
