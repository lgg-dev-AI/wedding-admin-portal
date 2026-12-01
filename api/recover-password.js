// ==========================================================================
// VERCEL SERVERLESS FUNCTION: /api/recover-password
// Genera nueva clave temporal segura en servidor, actualiza hash en paseboda-db
// y envía por correo usando remitente oficial (lib/mailer.js) sin exponer clave en JSON
// ==========================================================================

const crypto = require('crypto');
const { getClients, upsertClient } = require('../lib/db');
const { getMasterDevCredentials } = require('../lib/auth');
const { sendTransactionalEmail } = require('../lib/mailer');

function buildRecoveryEmailHtml({ name, email, password, portalUrl }) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Recuperación de Contraseña · PaseBoda</title>
</head>
<body style="margin:0; padding:0; background-color:#0b0f19; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#f8fafc;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0b0f19; width:100%; padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" style="max-width:600px; background:#111827; border:1px solid #1f2937; border-radius:18px; overflow:hidden;">
                    <tr>
                        <td height="4" style="background:linear-gradient(90deg, #d97706 0%, #fbbf24 50%, #d97706 100%);">&nbsp;</td>
                    </tr>
                    <tr>
                        <td style="padding:36px 36px 20px; text-align:center;">
                            <div style="font-size:28px; margin-bottom:10px;">💎</div>
                            <h1 style="margin:0 0 6px; font-size:22px; font-weight:800; color:#ffffff;">PaseBoda</h1>
                            <p style="margin:0; font-size:12px; color:#94a3b8; text-transform:uppercase; letter-spacing:0.08em;">Recuperación Segura de Acceso</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:10px 36px 28px;">
                            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:24px; text-align:left;">
                                <p style="margin:0 0 14px; font-size:15px; color:#f1f5f9;">
                                    Hola <strong style="color:#fbbf24;">${name || 'Wedding Planner'}</strong>,
                                </p>
                                <p style="margin:0 0 20px; font-size:14px; color:#cbd5e1; line-height:1.6;">
                                    Generamos tu clave de acceso actualizada para ingresar a tu cuenta de <strong>PaseBoda</strong> registrada con <strong>${email}</strong>:
                                </p>
                                <div style="background:#090d16; border:1px solid #374151; border-left:4px solid #d97706; border-radius:10px; padding:18px 20px; margin:20px 0;">
                                    <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.12em; color:#94a3b8; font-weight:700; margin-bottom:6px;">
                                        Clave de Acceso:
                                    </div>
                                    <div style="font-family:'Courier New', Courier, monospace; font-size:24px; font-weight:800; color:#fbbf24; letter-spacing:2px;">
                                        ${password}
                                    </div>
                                    <div style="margin-top:8px; font-size:12px; color:#64748b;">
                                        Usuario / Correo: <span style="color:#94a3b8;">${email}</span>
                                    </div>
                                </div>
                                <div style="text-align:center; margin:28px 0 10px;">
                                    <a href="${portalUrl}" target="_blank" style="display:inline-block; background:linear-gradient(135deg, #d97706 0%, #b45309 100%); color:#ffffff; font-weight:700; font-size:14px; padding:14px 32px; border-radius:10px; text-decoration:none;">
                                        ✨ Iniciar Sesión en PaseBoda →
                                    </a>
                                </div>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:20px 36px 32px; background:#0b0f19; border-top:1px solid #1f2937; text-align:center;">
                            <p style="margin:0; font-size:11px; color:#64748b;">
                                © 2026 PaseBoda · <a href="${portalUrl}" style="color:#94a3b8;">paseboda.com</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        const rawEmail = String((body && body.email) || '').trim().toLowerCase();
        if (!rawEmail || !rawEmail.includes('@')) {
            return res.status(400).json({ ok: false, error: 'Correo electrónico válido requerido.' });
        }

        const portalUrl = 'https://paseboda.com';
        const devCreds = getMasterDevCredentials();

        if (rawEmail === devCreds.email) {
            return res.status(200).json({
                ok: true,
                message: 'La cuenta Master Developer se administra mediante variables seguras de entorno en Vercel.'
            });
        }

        const clients = await getClients();
        const client = clients.find(c => (c.email || '').toLowerCase() === rawEmail);
        if (!client) {
            return res.status(404).json({
                ok: false,
                error: `No encontramos ninguna cuenta registrada con "${rawEmail}".`
            });
        }

        // Generar nueva clave temporal segura en servidor y guardar su hash en paseboda-db
        const tempPass = 'PB-' + crypto.randomInt(100000, 999999);
        await upsertClient({
            ...client,
            hasPermanentPassword: true,
            newPlainPassword: tempPass
        });

        const htmlContent = buildRecoveryEmailHtml({
            name: client.plannerName || client.agencyName || 'Wedding Planner',
            email: rawEmail,
            password: tempPass,
            portalUrl
        });

        const mailRes = await sendTransactionalEmail({
            to: [rawEmail],
            subject: '🔐 Tu Nueva Clave de Acceso · PaseBoda',
            html: htmlContent
        });

        return res.status(200).json({
            ok: true,
            email: rawEmail,
            deliveredExternally: mailRes.ok,
            domainVerified: mailRes.domainVerified,
            message: mailRes.ok
                ? `Enviamos tu nueva clave de acceso a ${rawEmail}.`
                : 'Se generó tu clave, pero la entrega directa requiere completar la verificación DNS de paseboda.com en Resend.'
        });
    } catch (err) {
        console.error('Error in /api/recover-password:', err);
        return res.status(500).json({ ok: false, error: err.message });
    }
};
