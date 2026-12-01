// ==========================================================================
// PASEBODA CENTRALIZED RESEND MAILER (lib/mailer.js)
// Usa dominio oficial verificado (RESEND_FROM_EMAIL = bienvenida@paseboda.com)
// ==========================================================================

const https = require('https');

const DEFAULT_OFFICIAL_FROM = 'PaseBoda <bienvenida@paseboda.com>';
const SANDBOX_FALLBACK_FROM = 'PaseBoda <onboarding@resend.dev>';

function postResendPayload(apiKey, payloadObj) {
    return new Promise((resolve) => {
        const jsonBody = JSON.stringify(payloadObj);
        const req = https.request('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(jsonBody)
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = data;
                try { parsed = JSON.parse(data); } catch (e) {}
                resolve({ status: res.statusCode, data: parsed });
            });
        });
        req.on('error', (err) => resolve({ status: 0, error: err.message }));
        req.write(jsonBody);
        req.end();
    });
}

/**
 * Envía un correo vía Resend usando el remitente oficial de dominio (bienvenida@paseboda.com).
 * Si el dominio aún está propagando DNS en Namecheap (403 validation_error),
 * reporta el aviso claramente e intenta respaldo para cuentas internas de administración.
 */
async function sendTransactionalEmail({ to, subject, html, attachments = [], replyTo = 'antigravitywebstudio@hotmail.com' }) {
    const apiKey = (process.env.RESEND_API_KEY || '').trim();
    if (!apiKey) {
        return { ok: false, error: 'RESEND_API_KEY no configurada en el servidor.' };
    }

    const fromAddress = (process.env.RESEND_FROM_EMAIL || DEFAULT_OFFICIAL_FROM).trim();
    const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
    if (recipients.length === 0) {
        return { ok: false, error: 'Sin destinatarios válidos.' };
    }

    const basePayload = {
        from: fromAddress,
        to: recipients,
        subject,
        html,
        reply_to: replyTo
    };
    if (Array.isArray(attachments) && attachments.length > 0) {
        basePayload.attachments = attachments;
    }

    const primaryResp = await postResendPayload(apiKey, basePayload);
    if (primaryResp.status >= 200 && primaryResp.status < 300) {
        return {
            ok: true,
            fromUsed: fromAddress,
            domainVerified: true,
            id: primaryResp.data && primaryResp.data.id,
            providerResponse: primaryResp
        };
    }

    // Si falla porque paseboda.com aún no termina de verificar DNS en Resend (403)
    const errMsg = (primaryResp.data && (primaryResp.data.message || primaryResp.data.error)) || primaryResp.error || '';
    const isDomainUnverified = primaryResp.status === 403 || /domain.*not verified|verify your domain/i.test(String(errMsg));

    if (isDomainUnverified && fromAddress !== SANDBOX_FALLBACK_FROM) {
        console.warn('[Resend] Dominio paseboda.com pendiente de verificación DNS en Namecheap:', errMsg);
        // Intentar respaldo al buzón propietario para no perder copia administrativa
        const fallbackPayload = {
            ...basePayload,
            from: SANDBOX_FALLBACK_FROM,
            to: ['luis.gongarza@gmail.com'],
            subject: `[Pendiente DNS paseboda.com → Para: ${recipients.join(', ')}] ${subject}`
        };
        const fbResp = await postResendPayload(apiKey, fallbackPayload);
        return {
            ok: false,
            domainVerified: false,
            ownerCopyDelivered: fbResp.status >= 200 && fbResp.status < 300,
            error: `El dominio paseboda.com aún no está verificado en Resend (${errMsg}). Verifica los registros SPF/DKIM en Namecheap para entregar directamente a clientes externos.`,
            providerResponse: primaryResp
        };
    }

    return {
        ok: false,
        domainVerified: !isDomainUnverified,
        error: String(errMsg || 'Error al enviar correo con Resend'),
        providerResponse: primaryResp
    };
}

module.exports = {
    DEFAULT_OFFICIAL_FROM,
    sendTransactionalEmail
};
