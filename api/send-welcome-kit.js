// ==========================================================================
// VERCEL SERVERLESS API: /api/send-welcome-kit
// Envía automáticamente el Kit Oficial de Bienvenida (Guía .pptx + Plantilla .xlsx)
// al confirmarse el pago en Stripe o manualmente desde Master Dev
// ==========================================================================

const fs = require('fs');
const path = require('path');
const { sendTransactionalEmail } = require('../lib/mailer');
const { extractRequestAuth } = require('../lib/auth');

function buildWelcomeKitEmailHtml({
    agencyName,
    plannerName,
    email,
    planName,
    nextDueDate,
    generatedPassword,
    portalUrl = 'https://paseboda.com'
}) {
    const pptxUrl = `${portalUrl}/kit-bienvenida/Guia_Completa_PaseBoda.pptx`;
    const xlsxUrl = `${portalUrl}/kit-bienvenida/Plantilla_Invitados_PaseBoda.xlsx`;
    const csvUrl = `${portalUrl}/kit-bienvenida/Plantilla_Invitados_PaseBoda.csv`;

    const credentialsBlock = generatedPassword
        ? `
        <div style="background:#090d16; border:1px solid #374151; border-left:4px solid #10b981; border-radius:12px; padding:18px 20px; margin:20px 0;">
            <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.12em; color:#34d399; font-weight:800; margin-bottom:8px;">
                🔑 Tus Credenciales de Acceso Activas
            </div>
            <div style="font-size:13px; color:#cbd5e1; margin-bottom:6px;">
                Usuario / Correo: <strong style="color:#ffffff;">${email}</strong>
            </div>
            <div style="font-size:13px; color:#cbd5e1;">
                Contraseña Inicial: <strong style="font-family:monospace; font-size:17px; color:#fbbf24; letter-spacing:1px;">${generatedPassword}</strong>
            </div>
        </div>`
        : `
        <div style="background:#090d16; border:1px solid #374151; border-left:4px solid #10b981; border-radius:12px; padding:16px 20px; margin:20px 0;">
            <div style="font-size:13px; color:#cbd5e1;">
                🔑 Ingresa en <a href="${portalUrl}" style="color:#fbbf24; font-weight:700;">paseboda.com</a> con tu correo registrado (<strong>${email}</strong>) y tu contraseña actual.
            </div>
        </div>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bienvenido a PaseBoda · Kit Oficial de Inicio</title>
</head>
<body style="margin:0; padding:0; background-color:#0b0f19; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#f8fafc;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0b0f19; width:100%; padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" style="max-width:620px; background:#111827; border:1px solid #1f2937; border-radius:18px; overflow:hidden;">
                    <tr>
                        <td height="5" style="background:linear-gradient(90deg, #c5a059 0%, #fbbf24 50%, #10b981 100%);">&nbsp;</td>
                    </tr>
                    <tr>
                        <td style="padding:36px 36px 18px; text-align:center;">
                            <div style="font-size:32px; margin-bottom:10px;">💍✨</div>
                            <h1 style="margin:0 0 6px; font-size:24px; font-weight:800; color:#ffffff;">
                                ¡Bienvenida a PaseBoda!
                            </h1>
                            <p style="margin:0; font-size:13px; color:#fbbf24; text-transform:uppercase; letter-spacing:0.08em; font-weight:700;">
                                Tu Suscripción Oficial Está Activa
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:10px 36px 28px;">
                            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:14px; padding:24px;">
                                <p style="margin:0 0 14px; font-size:15px; color:#f1f5f9; line-height:1.6;">
                                    Hola <strong style="color:#fbbf24;">${plannerName || agencyName || 'Wedding Planner'}</strong>,
                                </p>
                                <p style="margin:0 0 16px; font-size:14px; color:#cbd5e1; line-height:1.6;">
                                    Tu plan <strong>${planName || 'PaseBoda Pro'}</strong> para <strong>${agencyName || 'tu agencia'}</strong> ha quedado activado exitosamente${nextDueDate ? ` (vigencia actual hasta el <strong>${nextDueDate}</strong>)` : ''}.
                                </p>

                                ${credentialsBlock}

                                <div style="background:rgba(2,132,199,0.12); border:1px solid rgba(56,189,248,0.3); border-radius:12px; padding:18px 20px; margin:20px 0;">
                                    <div style="font-size:13px; font-weight:800; color:#38bdf8; margin-bottom:8px;">
                                        📦 Tu Kit Oficial de Bienvenida (Adjunto en este correo)
                                    </div>
                                    <p style="margin:0 0 12px; font-size:13px; color:#cbd5e1; line-height:1.55;">
                                        Adjuntamos tus archivos maestros para arrancar tu primera boda en minutos. También puedes descargarlos directamente aquí cuando los necesites:
                                    </p>
                                    <div style="margin-bottom:8px;">
                                        <a href="${pptxUrl}" target="_blank" style="color:#fbbf24; font-size:13px; font-weight:700; text-decoration:underline;">
                                            📊 Descargar Guía Completa PaseBoda (.PPTX)
                                        </a>
                                    </div>
                                    <div style="margin-bottom:8px;">
                                        <a href="${xlsxUrl}" target="_blank" style="color:#34d399; font-size:13px; font-weight:700; text-decoration:underline;">
                                            📗 Descargar Plantilla Oficial de Invitados (.XLSX)
                                        </a>
                                    </div>
                                    <div>
                                        <a href="${csvUrl}" target="_blank" style="color:#93c5fd; font-size:12px; font-weight:600; text-decoration:underline;">
                                            📄 Descargar Plantilla de Invitados en formato .CSV
                                        </a>
                                    </div>
                                </div>

                                <div style="text-align:center; margin:26px 0 8px;">
                                    <a href="${portalUrl}" target="_blank" style="display:inline-block; background:linear-gradient(135deg, #059669 0%, #047857 100%); color:#ffffff; font-weight:800; font-size:14px; padding:14px 32px; border-radius:10px; text-decoration:none;">
                                        🚀 Entrar a mi Torre de Control →
                                    </a>
                                </div>
                            </div>

                            <p style="margin:18px 0 0; font-size:12px; color:#94a3b8; text-align:center; line-height:1.5;">
                                ¿Necesitas ayuda personalizada con tu primer evento? Escríbenos por WhatsApp directo al <a href="https://wa.me/528122199352" style="color:#34d399; font-weight:700;">+52 81 2219 9352</a>.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 36px 28px; background:#0b0f19; border-top:1px solid #1f2937; text-align:center;">
                            <p style="margin:0; font-size:11px; color:#64748b;">
                                © 2026 PaseBoda · Antigravity Web Studio · <a href="${portalUrl}" style="color:#94a3b8;">paseboda.com</a>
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

function loadKitAttachments() {
    const kitDir = path.join(process.cwd(), 'kit-bienvenida');
    const files = [
        'Guia_Completa_PaseBoda.pptx',
        'Plantilla_Invitados_PaseBoda.xlsx'
    ];
    const attachments = [];
    for (const fileName of files) {
        const fullPath = path.join(kitDir, fileName);
        if (fs.existsSync(fullPath)) {
            attachments.push({
                filename: fileName,
                content: fs.readFileSync(fullPath).toString('base64')
            });
        }
    }
    return attachments;
}

async function sendWelcomeKitEmail({
    email,
    agencyName = 'Agencia Wedding Planner',
    plannerName = 'Wedding Planner',
    planName = 'Plan PaseBoda',
    nextDueDate = '',
    generatedPassword = ''
}) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Correo de destinatario inválido.' };
    }

    const html = buildWelcomeKitEmailHtml({
        agencyName,
        plannerName,
        email: cleanEmail,
        planName,
        nextDueDate,
        generatedPassword
    });

    const attachments = loadKitAttachments();

    return await sendTransactionalEmail({
        to: [cleanEmail],
        subject: `🎉 ¡Bienvenida a PaseBoda! Tu Acceso Activo + Kit de Inicio (${agencyName})`,
        html,
        attachments
    });
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

    const auth = extractRequestAuth(req);
    if (!auth || auth.role !== 'developer') {
        return res.status(403).json({ ok: false, error: 'Solo Master Developer puede disparar manualmente el Kit de Bienvenida (los cobros de Stripe lo envían de forma automática).' });
    }

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        const { email, agencyName, plannerName, planName, nextDueDate } = body || {};
        if (!email) {
            return res.status(400).json({ ok: false, error: 'Se requiere el correo del cliente.' });
        }

        const result = await sendWelcomeKitEmail({
            email,
            agencyName,
            plannerName,
            planName,
            nextDueDate
        });

        return res.status(result.ok ? 200 : 422).json(result);
    } catch (err) {
        console.error('[API /api/send-welcome-kit error]:', err);
        return res.status(500).json({ ok: false, error: err.message });
    }
};

module.exports.sendWelcomeKitEmail = sendWelcomeKitEmail;
