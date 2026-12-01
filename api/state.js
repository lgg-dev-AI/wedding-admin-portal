const telegramHandler = require('../lib/telegram');
// ==========================================================================
// VERCEL SERVERLESS API: /api/state
// Sincronización multi-dispositivo en la nube para Clientes, Pagos y Bodas
// ==========================================================================

const { extractRequestAuth } = require('../lib/auth');
const {
    sanitizeClientForResponse,
    getClients,
    saveClients,
    upsertClient,
    getPayments,
    recordPayment,
    getWedding,
    saveWedding,
    deleteWedding,
    getWeddingsForOwner,
    getAllCloudWeddings
} = require('../lib/db');

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.query && req.query.resource === 'telegram') return await telegramHandler(req, res);

    const auth = extractRequestAuth(req);
    if (!auth) {
        return res.status(401).json({ ok: false, error: 'Sesión expirada o no autorizada.' });
    }

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        const resource = (req.query && req.query.resource) || (body && body.resource) || 'bootstrap';

        // 1. BOOTSTRAP INICIAL AL RECARGAR PÁGINA EN CUALQUIER NAVEGADOR/DISPOSITIVO
        if (req.method === 'GET' && resource === 'bootstrap') {
            if (auth.role === 'developer') {
                const clients = (await getClients()).map(sanitizeClientForResponse);
                const payments = await getPayments();
                const weddings = await getAllCloudWeddings();
                return res.status(200).json({ ok: true, role: 'developer', clients, payments, weddings });
            }
            if (auth.role === 'planner') {
                const allClients = await getClients();
                const me = allClients.find(c => (c.email || '').toLowerCase() === (auth.email || '').toLowerCase());
                const weddings = await getWeddingsForOwner(auth.email);
                return res.status(200).json({
                    ok: true,
                    role: 'planner',
                    client: sanitizeClientForResponse(me),
                    weddings
                });
            }
            if (auth.role === 'couple') {
                const wedding = await getWedding(auth.weddingId);
                return res.status(200).json({
                    ok: true,
                    role: 'couple',
                    weddingId: auth.weddingId,
                    wedding
                });
            }
        }

        // 2. GESTIÓN DE CLIENTES SAAS (SOLO MASTER DEVELOPER)
        if (resource === 'clients') {
            if (auth.role !== 'developer') {
                return res.status(403).json({ ok: false, error: 'Acceso exclusivo Master Developer.' });
            }
            if (req.method === 'GET') {
                const clients = (await getClients()).map(sanitizeClientForResponse);
                const payments = await getPayments();
                return res.status(200).json({ ok: true, clients, payments });
            }
            if (req.method === 'POST') {
                if (body && body.client) {
                    const updated = await upsertClient(body.client);
                    const all = (await getClients()).map(sanitizeClientForResponse);
                    return res.status(200).json({ ok: true, client: sanitizeClientForResponse(updated), clients: all });
                }
                if (body && Array.isArray(body.clients)) {
                    const saved = await saveClients(body.clients);
                    return res.status(200).json({ ok: true, clients: saved.map(sanitizeClientForResponse) });
                }
                return res.status(400).json({ ok: false, error: 'Payload de clientes inválido.' });
            }
        }

        // 3. HISTORIAL DE PAGOS (MASTER DEVELOPER)
        if (resource === 'payment' && req.method === 'POST') {
            if (auth.role !== 'developer') {
                return res.status(403).json({ ok: false, error: 'Acceso exclusivo Master Developer.' });
            }
            const payments = await recordPayment(body.payment || {});
            return res.status(200).json({ ok: true, payments });
        }

        // 4. GUARDAR / LEER / ELIMINAR ESTADO DE BODA MULTI-DISPOSITIVO
        if (resource === 'wedding') {
            const weddingId = (req.query && req.query.id) || (body && body.weddingId) || (body && body.wedding && body.wedding.id);
            if (!weddingId) {
                return res.status(400).json({ ok: false, error: 'Falta weddingId.' });
            }

            const existing = await getWedding(weddingId);

            // Verificar aislamiento multi-tenant
            if (existing && auth.role === 'planner') {
                if (existing.ownerEmail && existing.ownerEmail.toLowerCase() !== (auth.email || '').toLowerCase()) {
                    return res.status(403).json({ ok: false, error: 'No tienes permiso sobre este evento.' });
                }
            }
            if (auth.role === 'couple' && auth.weddingId !== weddingId) {
                return res.status(403).json({ ok: false, error: 'Acceso restringido a tu boda asignada.' });
            }

            if (req.method === 'GET') {
                return res.status(200).json({ ok: true, wedding: existing });
            }

            if (req.method === 'POST') {
                const weddingData = (body && body.wedding) || {};
                const ownerEmail = existing && existing.ownerEmail
                    ? existing.ownerEmail
                    : (auth.role === 'planner' ? auth.email : (weddingData.ownerEmail || auth.email || ''));
                const saved = await saveWedding(weddingId, weddingData, ownerEmail);
                return res.status(200).json({ ok: true, wedding: saved });
            }

            if (req.method === 'DELETE') {
                if (auth.role === 'couple') {
                    return res.status(403).json({ ok: false, error: 'Los novios no pueden eliminar el evento.' });
                }
                await deleteWedding(weddingId);
                return res.status(200).json({ ok: true, deletedId: weddingId });
            }
        }

        return res.status(400).json({ ok: false, error: 'Operación no soportada.' });
    } catch (err) {
        console.error('[API /api/state error]:', err);
        return res.status(500).json({ ok: false, error: err.message });
    }
};
