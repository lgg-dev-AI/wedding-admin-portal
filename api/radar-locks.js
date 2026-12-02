// ==========================================================================
// VERCEL SERVERLESS API: SHARED WHATSAPP RADAR LOCKS RELAY (/api/radar-locks)
// Persistencia real en la nube (lib/db.js) + Cero credenciales hardcodeadas
// ==========================================================================

const { getRadarLocks, saveRadarLocks, getClients } = require('../lib/db');
const { extractRequestAuth } = require('../lib/auth');
const { applySecureHeaders, safeServerError } = require('../lib/security');
const { sendServerTelegram } = require('../lib/telegram');

const DEFAULT_LOCKS = [];

module.exports = async (req, res) => {
    applySecureHeaders(req, res, { methods: 'GET, POST, DELETE, OPTIONS' });

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const now = Date.now();
    let currentLocks = await getRadarLocks(DEFAULT_LOCKS);

    // 1. GET: Retornar lista de bloqueos desde la base de datos persistente
    if (req.method === 'GET') {
        return res.status(200).json({
            success: true,
            serverTimestamp: now,
            locks: currentLocks
        });
    }

    // 2. POST: Registrar nuevo bloqueo o actualización de despacho
    if (req.method === 'POST') {
        const auth = extractRequestAuth(req);
        if (!auth || (auth.role !== 'planner' && auth.role !== 'developer')) {
            return res.status(401).json({ success: false, error: 'Sesión no autorizada para reservar turnos en el radar.' });
        }
        if (auth.role === 'planner') {
            const clients = await getClients();
            const me = clients.find(c => (c.email || '').toLowerCase() === (auth.email || '').toLowerCase());
            if (!me || me.paymentStatus !== 'paid' || me.isSuspended || me.canSendWhatsApp === false) {
                return res.status(403).json({
                    success: false,
                    isTrialLocked: true,
                    error: '🔒 Acción no permitida. La reserva de turnos en el radar de WhatsApp requiere activar un plan oficial en PaseBoda.'
                });
            }
        }
        try {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
            if (body.isTrial === true || body.paymentStatus === 'trial_30_days' || body.paymentStatus === 'trial_15_days' || body.paymentStatus === 'demo_trial') {
                return res.status(403).json({
                    success: false,
                    isTrialLocked: true,
                    error: '🔒 Acción no permitida. La reserva de turnos en el radar de WhatsApp requiere activar un plan oficial en PaseBoda.'
                });
            }

            const {
                id,
                source,
                weddingName,
                templateName,
                startTimestamp,
                durationMinutes,
                cooldownMinutes,
                guestsCount,
                sentCount,
                failedCount,
                status,
                recipientLog
            } = body;

            if (!source || !startTimestamp) {
                return res.status(400).json({ success: false, error: 'Faltan parámetros requeridos (source, startTimestamp).' });
            }

            const startMs = Number(startTimestamp);
            const durMin = Number(durationMinutes) || (Number(guestsCount) > 50 ? 120 : 60);
            const endMs = startMs + (durMin * 60 * 1000);
            const COOLDOWN_BUFFER_MIN = Number(cooldownMinutes) || 30;
            const cooldownMs = COOLDOWN_BUFFER_MIN * 60 * 1000;
            const protectedEndMs = endMs + cooldownMs;
            const cleanWeddingName = (weddingName || '').trim().toLowerCase();

            const existingIdx = currentLocks.findIndex(item =>
                (id && item.id === id) ||
                (item.source === source && (item.weddingName || '').trim().toLowerCase() === cleanWeddingName && Math.abs(item.startTimestamp - startMs) < 60000)
            );

            // Chequeo de colisión considerando duración + cooldown
            for (let i = 0; i < currentLocks.length; i++) {
                const item = currentLocks[i];
                if (existingIdx === i || (id && item.id === id)) continue;

                const itemCooldownMs = (item.cooldownMinutes || 30) * 60 * 1000;
                const itemProtectedEndMs = item.endTimestamp + itemCooldownMs;

                if (itemProtectedEndMs > now) {
                    if (startMs < itemProtectedEndMs && protectedEndMs > item.startTimestamp) {
                        const freeTimeStr = new Date(itemProtectedEndMs).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
                        return res.status(409).json({
                            success: false,
                            collision: true,
                            message: `⚠️ Horario no disponible. Línea en uso por ${item.source === 'atelier' ? 'Atelier Studio' : 'PaseBoda'} (${item.weddingName}). Próximo turno libre a partir de las ${freeTimeStr} hrs.`,
                            nextFreeTimeStr: freeTimeStr,
                            conflictingLock: item
                        });
                    }
                }
            }

            const lockId = existingIdx >= 0 ? currentLocks[existingIdx].id : (id || `lock_${source}_${Date.now()}`);

            const newLock = {
                id: lockId,
                source: source === 'atelier' ? 'atelier' : 'paseboda',
                weddingName: weddingName || (source === 'atelier' ? 'Campaña Atelier Studio' : 'Boda PaseBoda'),
                templateName: templateName || (source === 'atelier' ? 'muestras_op1_invitacion' : 'paseboda_invitacion_1'),
                startTimestamp: startMs,
                endTimestamp: endMs,
                cooldownMinutes: COOLDOWN_BUFFER_MIN,
                protectedEndTimestamp: protectedEndMs,
                durationMinutes: durMin,
                guestsCount: Number(guestsCount) || 1,
                sentCount: Number(sentCount) || 0,
                failedCount: Number(failedCount) || 0,
                status: status || 'scheduled',
                recipientLog: recipientLog || (existingIdx >= 0 ? currentLocks[existingIdx].recipientLog : [])
            };

            const isNewBooking = existingIdx < 0;
            if (existingIdx >= 0) {
                currentLocks[existingIdx] = { ...currentLocks[existingIdx], ...newLock };
            } else {
                currentLocks.unshift(newLock);
            }
            await saveRadarLocks(currentLocks);

            if (isNewBooking) {
                const startStr = new Date(startMs).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
                const endStr = new Date(endMs).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
                const freeStr = new Date(protectedEndMs).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Monterrey' });
                const sourceIcon = source === 'atelier' ? '🎨 Atelier Studio' : '💍 PaseBoda';
                const durLabel = durMin >= 120 ? '2 horas' : '1 hora';

                const telegramMsg = `📅 <b>ENVÍO REGISTRADO EN EL RADAR</b>\n` +
                    `• <b>Plataforma:</b> ${sourceIcon}\n` +
                    `• <b>Evento:</b> ${newLock.weddingName}\n` +
                    `• <b>Invitados:</b> ${newLock.guestsCount} personas\n` +
                    `• <b>Ventana de Envío:</b> ${startStr} a ${endStr} hrs\n` +
                    `• 🔒 <b>LÍNEA BLOQUEADA POR:</b> ${durLabel} (+ 30 min cooldown)\n` +
                    `• 🛡️ <b>Margen de Enfriamiento:</b> ${endStr} a ${freeStr} hrs\n` +
                    `• ⏳ <b>Servicio disponible de nuevo a las:</b> <b>${freeStr} hrs</b>\n` +
                    `• 📡 <b>Estado:</b> ${newLock.status.toUpperCase()}`;

                await sendServerTelegram(telegramMsg);
            }

            return res.status(200).json({
                success: true,
                message: 'Bloqueo registrado exitosamente en la nube.',
                lock: newLock,
                locks: currentLocks
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    }

    // 3. DELETE: Eliminar bloqueo (solo Master Developer)
    if (req.method === 'DELETE') {
        const auth = extractRequestAuth(req);
        if (!auth || auth.role !== 'developer') {
            return res.status(403).json({ success: false, error: 'Solo Master Developer puede eliminar bloqueos del radar.' });
        }
        const idToDelete = (req.query && req.query.id) || (req.body && req.body.id);
        if (idToDelete) {
            currentLocks = currentLocks.filter(l => l.id !== idToDelete);
            await saveRadarLocks(currentLocks);
            return res.status(200).json({ success: true, message: `Bloqueo ${idToDelete} eliminado.`, locks: currentLocks });
        }
        return res.status(400).json({ success: false, error: 'Se requiere id para eliminar.' });
    }

    return res.status(405).json({ error: 'Método no permitido.' });
};
