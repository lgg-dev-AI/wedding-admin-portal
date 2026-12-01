// ==========================================================================
// VERCEL SERVERLESS FUNCTION: /api/charge
// Cobro real con PaymentMethod tokenizado por Stripe.js (bloquea tarjetas fake)
// Para suscripciones recurrentes se recomienda /api/create-checkout-session
// ==========================================================================

const { getPlanByKey, stripeRequest } = require('../lib/plans');
const { fulfillPaidCheckout } = require('../lib/activation');

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        const {
            planKey = 'intermediate',
            email,
            agencyName = 'Agencia Wedding Planner',
            plannerName = '',
            phone = '',
            paymentMethodId
        } = body || {};

        if (!email || !String(email).includes('@')) {
            return res.status(400).json({ success: false, error: 'Correo electrónico válido requerido.' });
        }

        // Bloquear estrictamente cualquier token de prueba fijo como pm_card_visa
        if (!paymentMethodId || paymentMethodId.startsWith('pm_card_') || !paymentMethodId.startsWith('pm_')) {
            return res.status(400).json({
                success: false,
                error: 'Se requiere un método de pago real tokenizado por Stripe Elements o usar Stripe Checkout.'
            });
        }

        // Monto determinado exclusivamente en servidor a partir del catálogo oficial
        const plan = getPlanByKey(planKey);
        if (!plan) {
            return res.status(400).json({ success: false, error: `Plan inválido: ${planKey}` });
        }

        const paymentIntentData = {
            amount: String(Math.round(plan.amount * 100)),
            currency: plan.currency,
            payment_method: paymentMethodId,
            confirm: 'true',
            description: `${plan.name} - ${agencyName}`,
            receipt_email: String(email).trim().toLowerCase(),
            'metadata[planKey]': plan.key,
            'metadata[email]': String(email).trim().toLowerCase(),
            'metadata[agencyName]': String(agencyName).slice(0, 120),
            'automatic_payment_methods[enabled]': 'true',
            'automatic_payment_methods[allow_redirects]': 'never'
        };

        const stripeResponse = await stripeRequest('POST', '/v1/payment_intents', paymentIntentData);

        if (stripeResponse.statusCode >= 200 && stripeResponse.statusCode < 300) {
            const pi = stripeResponse.data;
            if (pi.status === 'succeeded') {
                await fulfillPaidCheckout({
                    folio: pi.id,
                    planKey: plan.key,
                    email,
                    agencyName,
                    plannerName,
                    phone,
                    livemode: Boolean(pi.livemode),
                    triggerWelcomeEmail: true
                });
            }

            return res.status(200).json({
                success: pi.status === 'succeeded',
                id: pi.id,
                amount: pi.amount / 100,
                currency: pi.currency,
                status: pi.status,
                clientSecret: pi.client_secret,
                livemode: pi.livemode,
                stripeUrl: pi.livemode
                    ? `https://dashboard.stripe.com/payments/${pi.id}`
                    : `https://dashboard.stripe.com/test/payments/${pi.id}`
            });
        }

        return res.status(400).json({
            success: false,
            error: stripeResponse.data && stripeResponse.data.error
                ? stripeResponse.data.error.message
                : 'El banco rechazó el cargo o requiere autenticación 3D Secure.'
        });
    } catch (err) {
        console.error('Stripe Payment Intent error:', err);
        return res.status(500).json({ success: false, error: err.message });
    }
};
