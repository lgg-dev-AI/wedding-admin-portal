// ==========================================================================
// VERCEL SERVERLESS API: /api/telegram-alert
// Envío seguro de notificaciones administrativas a Telegram desde servidor
// Cero tokens de bot expuestos en el navegador
// ==========================================================================

const https = require('https');
const { extractRequestAuth } = require('../lib/auth');

function sendServerTelegram(text) {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
    if (!botToken || !chatId || !text) {
        return Promise.resolve({ ok: false, skipped: true });
    }

    return new Promise((resolve) => {
        const payload = JSON.stringify({
            chat_id: chatId,
            text: String(text),
            parse_mode: 'HTML',
            disable_web_page_preview: true
        });

        const req = https.request({
            hostname: 'api.telegram.org',
            path: `/bot${botToken}/sendMessage`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        }, (res) => {
            let raw = '';
            res.on('data', chunk => raw += chunk);
            res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300 }));
        });
        req.on('error', (err) => resolve({ ok: false, error: err.message }));
        req.write(payload);
        req.end();
    });
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

    // Requerir sesión autenticada o llamada interna
    const auth = extractRequestAuth(req);
    let body = req.body;
    if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (e) {}
    }

    const text = body && body.text;
    if (!text) return res.status(400).json({ ok: false, error: 'Texto requerido.' });

    // Permitir alertas de sistema y usuarios autenticados
    if (!auth && !(body && body.systemEvent)) {
        return res.status(401).json({ ok: false, error: 'No autorizado.' });
    }

    const result = await sendServerTelegram(text);
    return res.status(200).json(result);
};

module.exports.sendServerTelegram = sendServerTelegram;
