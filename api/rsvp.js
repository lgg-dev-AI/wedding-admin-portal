// ==========================================================================
// VERCEL SERVERLESS API: LIVE RSVP WEB RELAY (/api/rsvp)
// Persistencia en la nube (lib/db.js) + sincronización directa con la boda
// ==========================================================================

const { getRsvps, saveRsvps, getWedding, saveWedding } = require('../lib/db');
const { extractRequestAuth } = require('../lib/auth');
const { applySecureHeaders, stripHtmlTags, safeServerError } = require('../lib/security');

module.exports = async (req, res) => {
    applySecureHeaders(req, res, { allowPublicCors: req.method === 'POST' || req.method === 'OPTIONS', methods: 'GET, POST, OPTIONS' });

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const queryWedding = (req.query && req.query.wedding) || (req.body && req.body.weddingId);
    const weddingId = (queryWedding || 'aleypablo').toString().toLowerCase();

    try {
        const list = await getRsvps(weddingId);

        if (req.method === 'GET') {
            const auth = extractRequestAuth(req);
            if (!auth) {
                return res.status(401).json({ ok: false, error: 'Se requiere sesión autenticada para consultar confirmaciones.' });
            }
            const cloudWedding = await getWedding(weddingId);
            if (auth.role === 'planner' && cloudWedding && cloudWedding.ownerEmail && cloudWedding.ownerEmail.toLowerCase() !== (auth.email || '').toLowerCase()) {
                return res.status(403).json({ ok: false, error: 'No tienes permiso sobre este evento.' });
            }
            if (auth.role === 'couple' && auth.weddingId && auth.weddingId.toLowerCase() !== weddingId) {
                return res.status(403).json({ ok: false, error: 'Acceso restringido a tu boda asignada.' });
            }
            return res.status(200).json({
                ok: true,
                weddingId,
                total: list.length,
                rsvps: list
            });
        }

        if (req.method === 'POST') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
            const {
                name,
                phone,
                attendance = 'yes',
                passes = 1,
                adultsCount = 1,
                kidsCount = 0,
                companion = '',
                menu = '',
                allergies = 'Ninguna',
                song = '',
                message = ''
            } = body;

            if (!name || !String(name).trim()) {
                return res.status(400).json({ ok: false, error: 'Nombre de invitado requerido' });
            }

            const cleanName = stripHtmlTags(name, 120);
            const cleanPhone = stripHtmlTags(phone, 30);
            const isAttending = (attendance === 'yes');
            const safePasses = isAttending ? Math.min(Math.max(parseInt(passes, 10) || 1, 1), 12) : 0;
            const safeAdults = isAttending ? Math.min(Math.max(parseInt(adultsCount, 10) || 1, 0), 12) : 0;
            const safeKids = isAttending ? Math.min(Math.max(parseInt(kidsCount, 10) || 0, 0), 12) : 0;

            const newRsvp = {
                id: 'rsvp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
                weddingId,
                name: cleanName,
                phone: cleanPhone,
                attendance: isAttending ? 'yes' : 'no',
                status: isAttending ? 'confirmed' : 'declined',
                passes: safePasses,
                adultsCount: safeAdults,
                kidsCount: safeKids,
                companion: stripHtmlTags(companion, 120),
                menu: stripHtmlTags(menu || 'Menú Fijo de Gala', 80),
                allergies: stripHtmlTags(allergies || 'Ninguna', 160),
                song: stripHtmlTags(song, 120),
                message: stripHtmlTags(message, 500),
                createdAt: new Date().toISOString()
            };

            const cleanDigits = cleanPhone.replace(/\D/g, '');
            const last10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;

            const existingIdx = list.findIndex(r => {
                const rDigits = String(r.phone || '').replace(/\D/g, '');
                const rLast10 = rDigits.length >= 10 ? rDigits.slice(-10) : rDigits;
                const phoneMatch = last10.length >= 8 && rLast10.length >= 8 && last10 === rLast10;
                const nameMatch = String(r.name || '').toLowerCase() === cleanName.toLowerCase();
                return phoneMatch || nameMatch;
            });

            if (existingIdx >= 0) {
                list[existingIdx] = {
                    ...list[existingIdx],
                    ...newRsvp,
                    id: list[existingIdx].id,
                    updatedAt: new Date().toISOString()
                };
            } else {
                list.unshift(newRsvp);
            }

            await saveRsvps(weddingId, list);

            // Actualizar también directamente la boda persistente si existe en la nube
            const cloudWedding = await getWedding(weddingId);
            if (cloudWedding && Array.isArray(cloudWedding.guests)) {
                const guestMatch = cloudWedding.guests.find(g => {
                    const gDigits = String(g.phone || '').replace(/\D/g, '');
                    const gLast10 = gDigits.length >= 10 ? gDigits.slice(-10) : gDigits;
                    return (last10.length >= 8 && gLast10 === last10) ||
                           String(g.name || '').trim().toLowerCase() === cleanName.toLowerCase();
                });

                if (guestMatch) {
                    guestMatch.status = newRsvp.status;
                    if (newRsvp.passes > 0) guestMatch.confirmedPasses = Math.min(newRsvp.passes, guestMatch.passes || newRsvp.passes);
                    if (newRsvp.companion) guestMatch.companion = newRsvp.companion;
                    if (newRsvp.menu) {
                        guestMatch.menu = newRsvp.menu;
                        guestMatch.guest1Menu = newRsvp.menu;
                    }
                    if (newRsvp.allergies) {
                        guestMatch.allergies = newRsvp.allergies;
                        guestMatch.guest1Allergies = newRsvp.allergies;
                    }
                } else {
                    cloudWedding.guests.push({
                        id: 'g_web_' + Date.now(),
                        name: cleanName,
                        phone: cleanPhone,
                        email: '',
                        passes: Math.max(1, newRsvp.passes),
                        confirmedPasses: newRsvp.passes,
                        companion: newRsvp.companion,
                        menu: newRsvp.menu,
                        allergies: newRsvp.allergies,
                        guest1Menu: newRsvp.menu,
                        guest1Allergies: newRsvp.allergies,
                        status: newRsvp.status,
                        tableId: null,
                        source: 'web_invitation',
                        createdAt: newRsvp.createdAt
                    });
                }
                await saveWedding(weddingId, cloudWedding, cloudWedding.ownerEmail || '');
            }

            return res.status(200).json({
                ok: true,
                message: 'Confirmación registrada exitosamente en la nube',
                rsvp: newRsvp
            });
        }

        return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    } catch (err) {
        return safeServerError(res, err, 'Error interno al procesar RSVP.');
    }
};
