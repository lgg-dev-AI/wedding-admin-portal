// ==========================================================================
// VERCEL SERVERLESS FUNCTION: META WHATSAPP CLOUD API DIRECT DISPATCH
// Credenciales cargadas exclusivamente desde process.env (sin hardcode)
// ==========================================================================

const https = require('https');
const { getRadarLocks, getClients } = require('../lib/db');
const { extractRequestAuth } = require('../lib/auth');
const { applySecureHeaders, safeServerError } = require('../lib/security');

const TEMPLATE_MAPPING = {
    'paseboda_invitacion_1': 'muestras_op1_invitacion',
    'paseboda_invitacion_2': 'muestras_op2_invitacion',
    'paseboda_invitacion_3': 'muestras_op3_invitacion',
    'paseboda_recordatorio_1': 'muestras_op1_recordatorio',
    'paseboda_recordatorio_2': 'muestras_op2_recordatorio',
    'paseboda_recordatorio_3': 'recordatorio_reserva_boda',
    'paseboda_pase_mesa_1': 'aviso_logistica_evento_boda',
    'paseboda_destino_1': 'muestras_op1_invitacion',
    'paseboda_destino_2': 'muestras_op2_invitacion'
};

function sendMetaWhatsApp(toPhone, messageBody, templatePayload = null, extraData = {}) {
    const phoneNumberId = (process.env.META_PHONE_NUMBER_ID || '').trim();
    const accessToken = (process.env.META_ACCESS_TOKEN || '').trim();

    if (!phoneNumberId || !accessToken) {
        return Promise.resolve({
            success: false,
            statusCode: 500,
            error: 'Configuración META_PHONE_NUMBER_ID / META_ACCESS_TOKEN ausente en variables de entorno del servidor.'
        });
    }

    return new Promise((resolve, reject) => {
        let cleanDigits = (toPhone || '').replace(/[^0-9]/g, '');
        if (cleanDigits.length === 10) {
            cleanDigits = '521' + cleanDigits;
        } else if (cleanDigits.length === 12 && cleanDigits.startsWith('52') && !cleanDigits.startsWith('521')) {
            cleanDigits = '521' + cleanDigits.substring(2);
        }

        let payloadObj;
        if (templatePayload && templatePayload.name) {
            const mappedName = TEMPLATE_MAPPING[templatePayload.name] || templatePayload.name;
            payloadObj = {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: cleanDigits,
                type: 'template',
                template: {
                    name: mappedName,
                    language: { code: templatePayload.language || 'es_MX' },
                    components: templatePayload.components || []
                }
            };
        } else {
            const pCount = extraData.passes || 1;
            const pText = pCount > 1 ? `${pCount} pases` : '1 pase';
            payloadObj = {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: cleanDigits,
                type: 'template',
                template: {
                    name: 'notificacion_reservas_bodas',
                    language: { code: 'es_MX' },
                    components: [
                        {
                            type: 'body',
                            parameters: [
                                { type: 'text', text: extraData.name || 'Invitado de Honor' },
                                { type: 'text', text: pText },
                                { type: 'text', text: extraData.couple || 'Sofía & Alejandro' },
                                { type: 'text', text: extraData.date || '24 de Octubre, 2027' },
                                { type: 'text', text: extraData.venue || 'Hacienda Fundadores' },
                                { type: 'text', text: extraData.liveUrl || 'https://paseboda.com' }
                            ]
                        }
                    ]
                }
            };
        }

        const payload = JSON.stringify(payloadObj);

        const options = {
            hostname: 'graph.facebook.com',
            port: 443,
            path: `/v21.0/${phoneNumberId}/messages`,
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        };

        const req = https.request(options, (res) => {
            let resData = '';
            res.on('data', chunk => resData += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(resData);
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        const msgId = (parsed.messages && parsed.messages[0]) ? parsed.messages[0].id : 'OK';
                        resolve({ success: true, messageId: msgId, to: cleanDigits, details: parsed });
                    } else {
                        const errMsg = (parsed.error && parsed.error.message) ? parsed.error.message : resData;
                        resolve({ success: false, statusCode: res.statusCode, error: errMsg, code: parsed.error?.code, details: parsed });
                    }
                } catch (e) {
                    resolve({ success: false, statusCode: res.statusCode, error: resData });
                }
            });
        });

        req.on('error', err => reject(err));
        req.write(payload);
        req.end();
    });
}

async function checkActiveRadarLock() {
    try {
        const now = Date.now();
        const cloudLocks = await getRadarLocks([]);
        const localConflict = cloudLocks.find(l => l.source === 'atelier' && now >= l.startTimestamp && now < (l.protectedEndTimestamp || (l.endTimestamp + 30 * 60 * 1000)));
        if (localConflict) {
            const freeTimeStr = new Date(localConflict.protectedEndTimestamp || (localConflict.endTimestamp + 30 * 60 * 1000)).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
            return { blocked: true, message: `⚠️ Envío bloqueado: Línea oficial en uso por Atelier Studio (${localConflict.weddingName}). Próximo turno libre a partir de las ${freeTimeStr} hrs.` };
        }
    } catch (e) {}

    return new Promise((resolve) => {
        try {
            https.get('https://api.restful-api.dev/objects/ff808181a09d98f701a1aa11ef9b3c8b', (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        const locks = (parsed && parsed.data && Array.isArray(parsed.data.locks)) ? parsed.data.locks : [];
                        const now = Date.now();
                        const conflict = locks.find(l => l.source === 'atelier' && now >= l.startTimestamp && now < (l.protectedEndTimestamp || (l.endTimestamp + 30 * 60 * 1000)));
                        if (conflict) {
                            const freeTimeStr = new Date(conflict.protectedEndTimestamp || (conflict.endTimestamp + 30 * 60 * 1000)).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
                            return resolve({ blocked: true, message: `⚠️ Envío bloqueado: Línea oficial en uso por Atelier Studio (${conflict.weddingName}). Próximo turno libre a partir de las ${freeTimeStr} hrs.` });
                        }
                    } catch (e) {}
                    resolve({ blocked: false });
                });
            }).on('error', () => resolve({ blocked: false }));
        } catch (e) {
            resolve({ blocked: false });
        }
    });
}

module.exports = async (req, res) => {
    applySecureHeaders(req, res, { methods: 'POST, OPTIONS' });

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

    const auth = extractRequestAuth(req);
    if (!auth || (auth.role !== 'planner' && auth.role !== 'developer')) {
        return res.status(401).json({ success: false, error: 'Sesión no autorizada para envíos oficiales.' });
    }

    if (auth.role === 'planner') {
        const clients = await getClients();
        const me = clients.find(c => (c.email || '').toLowerCase() === (auth.email || '').toLowerCase());
        if (!me || me.paymentStatus !== 'paid' || me.isSuspended || me.canSendWhatsApp === false) {
            return res.status(403).json({
                success: false,
                isTrialLocked: true,
                error: '🔒 Acción no permitida. Los envíos oficiales de WhatsApp requieren un plan activo pagado en PaseBoda.'
            });
        }
    }

    const lockCheck = await checkActiveRadarLock();
    if (lockCheck.blocked) {
        return res.status(409).json({ success: false, blockedByRadar: true, message: lockCheck.message });
    }

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        body = body || {};

        if (body.isTrial === true || body.paymentStatus === 'trial_30_days' || body.paymentStatus === 'trial_15_days' || body.paymentStatus === 'demo_trial') {
            return res.status(403).json({
                success: false,
                isTrialLocked: true,
                error: '🔒 Acción no permitida. Los envíos oficiales de WhatsApp están bloqueados durante el periodo de prueba. Activa tu plan en PaseBoda.'
            });
        }

        const { to, message, template, batch } = body;

        if (Array.isArray(batch) && batch.length > 0) {
            const results = [];
            for (const item of batch) {
                if (!item.to) continue;
                try {
                    const r = await sendMetaWhatsApp(item.to, item.message, item.template || template, item);
                    results.push({ to: item.to, guestId: item.guestId, name: item.name, ...r });
                } catch (err) {
                    results.push({ to: item.to, guestId: item.guestId, name: item.name, success: false, error: err.message });
                }
            }
            return res.status(200).json({ success: true, batchResults: results });
        }

        if (!to) {
            return res.status(400).json({ error: 'Falta el parámetro requerido: "to"' });
        }

        const result = await sendMetaWhatsApp(to, message, template, body);
        return res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
        return safeServerError(res, err, 'Error interno al procesar envío de WhatsApp.');
    }
};
