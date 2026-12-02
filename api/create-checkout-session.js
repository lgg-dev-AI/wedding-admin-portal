const legacyChargeHandler = require('../lib/charge');
// ==========================================================================
// VERCEL SERVERLESS API: /api/create-checkout-session
// Crea sesiones reales de Stripe Checkout (Suscripción Mensual/Anual o Pago Único)
// y verifica retorno exitoso para hidratación instantánea en cliente
// ==========================================================================

const { getPlanByKey, stripeRequest } = require('../lib/plans');
const { getClients, upsertClient, sanitizeClientForResponse, getWeddingsForOwner, isWebhookProcessed, markWebhookProcessed } = require('../lib/db');
const { createAuthToken } = require('../lib/auth');
const { fulfillPaidCheckout } = require('../lib/activation');
const { applySecureHeaders, safeServerError } = require('../lib/security');

function resolveOrigin(req) {
    const proto = (req.headers && req.headers['x-forwarded-proto']) || 'https';
    const host = (req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || 'paseboda.com';
    if (host.includes('localhost') || host.includes('127.0.0.1')) {
        return `http://${host}`;
    }
    return `${proto}://${host}`;
}

module.exports = async (req, res) => {
    applySecureHeaders(req, res, { methods: 'GET, POST, OPTIONS' });

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.query && req.query.route === 'charge') return await legacyChargeHandler(req, res);

    try {
        // 1. GET: Verificar sesión de Stripe Checkout al regresar de pagar (?session_id=cs_...)
        if (req.method === 'GET') {
            const sessionId = (req.query && req.query.session_id) ? String(req.query.session_id).trim() : '';
            if (!sessionId || !sessionId.startsWith('cs_')) {
                return res.status(400).json({ ok: false, error: 'session_id inválido.' });
            }

            const stripeRes = await stripeRequest('GET', `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
            if (stripeRes.statusCode < 200 || stripeRes.statusCode >= 300) {
                return res.status(400).json({ ok: false, error: 'No se pudo consultar la sesión de pago en Stripe.' });
            }

            const session = stripeRes.data;
            if (session.payment_status !== 'paid') {
                return res.status(402).json({
                    ok: false,
                    paymentStatus: session.payment_status,
                    error: 'El pago aún no figura como liquidado en Stripe.'
                });
            }

            const meta = session.metadata || {};
            const email = (meta.email || session.customer_email || (session.customer_details && session.customer_details.email) || '').trim().toLowerCase();
            const planKey = meta.planKey || 'intermediate';
            const folio = session.payment_intent || session.subscription || session.id;

            const fulfilled = await fulfillPaidCheckout({
                folio,
                planKey,
                email,
                agencyName: meta.agencyName || 'Agencia Wedding Planner',
                plannerName: meta.plannerName || meta.agencyName || 'Wedding Planner',
                phone: meta.phone || '',
                stripeCustomerId: session.customer || '',
                stripeSubscriptionId: session.subscription || '',
                livemode: Boolean(session.livemode),
                triggerWelcomeEmail: true
            });

            const redeemKey = `redeem_${session.id}`;
            const alreadyRedeemed = await isWebhookProcessed(redeemKey);
            const token = alreadyRedeemed ? null : createAuthToken({ role: 'planner', email, clientId: fulfilled.client.id });
            if (!alreadyRedeemed) {
                await markWebhookProcessed(redeemKey, 'checkout_return_redeem');
            }
            const weddings = token ? await getWeddingsForOwner(email) : [];

            return res.status(200).json({
                ok: true,
                token,
                role: 'planner',
                client: sanitizeClientForResponse(fulfilled.client),
                weddings,
                planName: fulfilled.plan.name,
                amount: fulfilled.plan.amount,
                folio: fulfilled.folio,
                nextDueDate: fulfilled.nextDueDate
            });
        }

        // 2. POST: Crear nueva Stripe Checkout Session real (Suscripción o Pago Único)
        if (req.method !== 'POST') {
            return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
        }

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
            password = ''
        } = body || {};

        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
            return res.status(400).json({ ok: false, error: 'Ingresa un correo electrónico válido.' });
        }

        const plan = getPlanByKey(planKey);
        if (!plan) {
            return res.status(400).json({ ok: false, error: `Plan no válido: ${planKey}` });
        }

        const cleanPhoneDigits = String(phone || '').replace(/\D/g, '');
        const phoneLast10 = cleanPhoneDigits.length >= 10 ? cleanPhoneDigits.slice(-10) : cleanPhoneDigits;

        // Candado anti-abuso en servidor para Pase Boda Única
        if (plan.key === 'single_wedding') {
            if (phoneLast10.length < 8) {
                return res.status(400).json({ ok: false, error: 'Ingresa un número celular / WhatsApp válido para registrar tu Pase Boda Única.' });
            }
            const allClients = await getClients();
            const dupPhone = allClients.find(c => {
                const cDigits = String(c.phone || '').replace(/\D/g, '');
                const cLast10 = cDigits.length >= 10 ? cDigits.slice(-10) : cDigits;
                return c.planTier === 'single_wedding' &&
                       c.paymentStatus === 'paid' &&
                       !c.isSuspended &&
                       cLast10 === phoneLast10 &&
                       (c.email || '').toLowerCase() !== cleanEmail;
            });
            if (dupPhone) {
                return res.status(409).json({
                    ok: false,
                    error: 'Este número de WhatsApp ya cuenta con un Pase Boda Única activo. Para múltiples bodas, selecciona el Plan Signature Pro.'
                });
            }
        }

        // Pre-guardar perfil (y contraseña hasheada si viene de registro nuevo) antes de redirigir a Stripe
        if (password && String(password).trim().length >= 4) {
            const allClients = await getClients();
            const existing = allClients.find(c => (c.email || '').toLowerCase() === cleanEmail);
            await upsertClient({
                ...(existing || {}),
                email: cleanEmail,
                agencyName: String(agencyName || 'Agencia Wedding Planner').trim(),
                plannerName: String(plannerName || agencyName || 'Wedding Planner').trim(),
                phone: String(phone || '').trim(),
                hasPermanentPassword: true,
                newPlainPassword: String(password).trim()
            });
        }

        const origin = resolveOrigin(req);
        const params = {
            mode: plan.mode, // 'subscription' o 'payment'
            customer_email: cleanEmail,
            'payment_method_types[0]': 'card',
            'line_items[0][quantity]': '1',
            'line_items[0][price_data][currency]': plan.currency,
            'line_items[0][price_data][unit_amount]': String(Math.round(plan.amount * 100)),
            'line_items[0][price_data][product_data][name]': plan.name,
            'line_items[0][price_data][product_data][description]': `Acceso oficial PaseBoda (${agencyName})`,
            'metadata[planKey]': plan.key,
            'metadata[baseTier]': plan.baseTier,
            'metadata[email]': cleanEmail,
            'metadata[agencyName]': String(agencyName || '').slice(0, 120),
            'metadata[plannerName]': String(plannerName || agencyName || '').slice(0, 120),
            'metadata[phone]': String(phone || '').slice(0, 40),
            success_url: `${origin}/?stripe_checkout=success&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/?stripe_checkout=cancelled`,
            locale: 'es-419'
        };

        if (plan.mode === 'subscription' && plan.interval) {
            params['line_items[0][price_data][recurring][interval]'] = plan.interval;
            params['subscription_data[metadata][planKey]'] = plan.key;
            params['subscription_data[metadata][email]'] = cleanEmail;
            params['subscription_data[metadata][agencyName]'] = String(agencyName || '').slice(0, 120);
            params['subscription_data[metadata][phone]'] = String(phone || '').slice(0, 40);
        }

        const stripeRes = await stripeRequest('POST', '/v1/checkout/sessions', params);
        if (stripeRes.statusCode >= 200 && stripeRes.statusCode < 300 && stripeRes.data && stripeRes.data.url) {
            return res.status(200).json({
                ok: true,
                sessionId: stripeRes.data.id,
                checkoutUrl: stripeRes.data.url,
                livemode: stripeRes.data.livemode
            });
        }

        const stripeErr = (stripeRes.data && stripeRes.data.error && stripeRes.data.error.message) || 'No se pudo iniciar la sesión de pago en Stripe.';
        return res.status(400).json({ ok: false, error: stripeErr });
    } catch (err) {
        return safeServerError(res, err, 'Error interno al procesar sesión de pago.');
    }
};
