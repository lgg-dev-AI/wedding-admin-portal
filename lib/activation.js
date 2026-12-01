// ==========================================================================
// PASEBODA SUBSCRIPTION ACTIVATION SERVICE (lib/activation.js)
// Activa de forma idempotente la cuenta tras cobro real y envía Kit Bienvenida
// ==========================================================================

const crypto = require('crypto');
const { getPlanByKey } = require('./plans');
const { getClients, upsertClient, recordPayment } = require('./db');
const { sendServerTelegram } = require('../api/telegram-alert');

/**
 * Activa el plan pagado en paseboda-db, registra en historial contable
 * y dispara el Kit de Bienvenida por correo si aún no se había enviado para este folio.
 */
async function fulfillPaidCheckout({
    folio,
    planKey,
    email,
    agencyName,
    plannerName,
    phone,
    stripeCustomerId = '',
    stripeSubscriptionId = '',
    livemode = true,
    triggerWelcomeEmail = true
}) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Email requerido para activar suscripción.');

    const plan = getPlanByKey(planKey) || getPlanByKey('intermediate');
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + (plan.durationDays || 30));
    const nextDueDateStr = nextDate.toISOString().split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];

    const clients = await getClients();
    const existing = clients.find(c => (c.email || '').toLowerCase() === cleanEmail);

    // Si es un cliente totalmente nuevo sin contraseña previa, asignarle clave segura inicial para enviarle en el Kit
    let generatedPassword = '';
    if (!existing || !existing.passwordHash) {
        generatedPassword = 'PB-' + crypto.randomInt(100000, 999999);
    }

    const updatedPayload = {
        ...(existing || {}),
        email: cleanEmail,
        agencyName: agencyName || (existing && existing.agencyName) || 'Agencia Wedding Planner',
        plannerName: plannerName || (existing && existing.plannerName) || agencyName || 'Wedding Planner',
        phone: phone || (existing && existing.phone) || '',
        planTier: plan.baseTier,
        billingCycle: plan.interval || 'one_time',
        maxWeddings: plan.maxWeddings,
        monthlyFee: plan.amount,
        billingCycleDay: new Date().getDate(),
        lastPaymentDate: todayStr,
        nextDueDate: nextDueDateStr,
        paymentStatus: 'paid',
        isSuspended: false,
        suspensionNotice: '',
        status: 'active',
        canSendWhatsApp: true,
        canDownloadReports: true,
        canViewReports: true,
        stripeCustomerId: stripeCustomerId || (existing && existing.stripeCustomerId) || '',
        stripeSubscriptionId: stripeSubscriptionId || (existing && existing.stripeSubscriptionId) || ''
    };

    if (generatedPassword) {
        updatedPayload.hasPermanentPassword = true;
        updatedPayload.newPlainPassword = generatedPassword;
    }

    const alreadyFulfilledThisFolio = Boolean(existing && existing.lastFulfilledFolio === folio);
    updatedPayload.lastFulfilledFolio = folio;

    const savedClient = await upsertClient(updatedPayload);

    const stripeUrl = livemode
        ? `https://dashboard.stripe.com/payments/${folio}`
        : `https://dashboard.stripe.com/test/payments/${folio}`;

    await recordPayment({
        id: folio,
        date: new Date().toISOString(),
        agencyName: savedClient.agencyName,
        email: cleanEmail,
        planTier: plan.key,
        planName: plan.name,
        amount: plan.amount,
        currency: 'MXN',
        method: plan.mode === 'subscription' ? 'Stripe Suscripción Automática' : 'Stripe Pago Único',
        status: 'succeeded',
        stripeUrl
    });

    let welcomeEmailResult = null;
    if (!alreadyFulfilledThisFolio) {
        // 1. Alerta inmediata a Telegram
        const tgMsg =
            `💳 <b>¡NUEVO PAGO CONFIRMADO EN PASEBODA!</b>\n` +
            `• <b>Agencia:</b> ${savedClient.agencyName}\n` +
            `• <b>Correo:</b> ${cleanEmail}\n` +
            `• <b>Plan:</b> ${plan.name}\n` +
            `• <b>Monto:</b> $${plan.amount.toLocaleString('es-MX')} MXN\n` +
            `• <b>Vigencia hasta:</b> ${nextDueDateStr}\n` +
            `• <b>Folio Stripe:</b> <code>${folio}</code>`;
        await sendServerTelegram(tgMsg);

        // 2. Disparar Kit de Bienvenida automático por correo con adjuntos (.pptx y .xlsx)
        if (triggerWelcomeEmail) {
            try {
                const { sendWelcomeKitEmail } = require('../api/send-welcome-kit');
                welcomeEmailResult = await sendWelcomeKitEmail({
                    email: cleanEmail,
                    agencyName: savedClient.agencyName,
                    plannerName: savedClient.plannerName,
                    planName: plan.name,
                    nextDueDate: nextDueDateStr,
                    generatedPassword
                });
                if (welcomeEmailResult && welcomeEmailResult.ok) {
                    await upsertClient({
                        ...savedClient,
                        welcomeKitSentAt: new Date().toISOString()
                    });
                }
            } catch (wkErr) {
                console.warn('[Activation] Aviso al enviar Kit de Bienvenida:', wkErr.message);
            }
        }
    }

    return {
        client: savedClient,
        plan,
        nextDueDate: nextDueDateStr,
        folio,
        welcomeEmailResult
    };
}

module.exports = {
    fulfillPaidCheckout
};
