const recoverPasswordHandler = require('../lib/recover-password');
// ==========================================================================
// VERCEL SERVERLESS API: /api/auth
// Autenticación segura en servidor para Master Dev, Wedding Planners y Novios
// ==========================================================================

const {
    getMasterDevCredentials,
    hashPassword,
    verifyPassword,
    createAuthToken,
    extractRequestAuth
} = require('../lib/auth');
const { applySecureHeaders, safeServerError } = require('../lib/security');

const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

function getRateLimitKey(req, identifier) {
    const fwd = (req.headers && req.headers['x-forwarded-for']) || '';
    const ip = String(fwd).split(',')[0].trim() || 'unknown';
    return `${ip}:${String(identifier || '').toLowerCase()}`;
}

function checkRateLimit(key) {
    const entry = loginAttempts.get(key);
    if (!entry) return { blocked: false };
    if (Date.now() > entry.resetAt) {
        loginAttempts.delete(key);
        return { blocked: false };
    }
    if (entry.count >= MAX_LOGIN_ATTEMPTS) {
        const mins = Math.ceil((entry.resetAt - Date.now()) / 60000);
        return { blocked: true, message: `⏳ Demasiados intentos fallidos. Por seguridad intenta de nuevo en ${mins} minuto(s).` };
    }
    return { blocked: false };
}

function recordFailedAttempt(key) {
    const now = Date.now();
    const entry = loginAttempts.get(key);
    if (!entry || now > entry.resetAt) {
        loginAttempts.set(key, { count: 1, resetAt: now + LOCK_WINDOW_MS });
    } else {
        entry.count += 1;
    }
}

function clearAttempts(key) {
    loginAttempts.delete(key);
}

const {
    sanitizeClientForResponse,
    getClients,
    upsertClient,
    getPayments,
    getWeddingsIndex,
    getWedding,
    getWeddingsForOwner,
    getAllCloudWeddings
} = require('../lib/db');

const BUILTIN_DEMO_COUPLES = {
    'sofia-y-alejandro': { id: 'aura', pass: 'boda2027', couple: 'Sofía & Alejandro' },
    'aura': { id: 'aura', pass: 'boda2027', couple: 'Sofía & Alejandro' },
    'camila-y-diego': { id: 'camila', pass: 'boda2027', couple: 'Camila & Diego' },
    'camila': { id: 'camila', pass: 'boda2027', couple: 'Camila & Diego' },
    'valeria-y-mateo': { id: 'riviera', pass: 'boda2027', couple: 'Valeria & Mateo' },
    'riviera': { id: 'riviera', pass: 'boda2027', couple: 'Valeria & Mateo' },
    'isabella-y-lucas': { id: 'tuscany', pass: 'boda2027', couple: 'Isabella & Lucas' },
    'tuscany': { id: 'tuscany', pass: 'boda2027', couple: 'Isabella & Lucas' }
};

function normalizeSlug(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

module.exports = async (req, res) => {
    applySecureHeaders(req, res, { methods: 'POST, OPTIONS' });

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.query && req.query.route === 'recover') return await recoverPasswordHandler(req, res);
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) {}
        }
        const { action = 'login', email, user, password, pin, agencyName, plannerName, phone } = body || {};

        // 1. DESBLOQUEAR CONSOLA MASTER DEV CON PIN EN SERVIDOR
        if (action === 'unlock_dev') {
            const devCreds = getMasterDevCredentials();
            const rlKey = getRateLimitKey(req, devCreds.email);
            const rl = checkRateLimit(rlKey);
            if (rl.blocked) return res.status(429).json({ ok: false, error: rl.message });

            if (!devCreds.password || !verifyPassword(pin || password, devCreds.password)) {
                recordFailedAttempt(rlKey);
                return res.status(401).json({ ok: false, error: 'PIN de desarrollador inválido.' });
            }
            clearAttempts(rlKey);
            const token = createAuthToken({ role: 'developer', email: devCreds.email });
            const clients = (await getClients()).map(sanitizeClientForResponse);
            const payments = await getPayments();
            return res.status(200).json({
                ok: true,
                role: 'developer',
                email: devCreds.email,
                token,
                clients,
                payments
            });
        }

        // 2. REGISTRO DE PRUEBA GRATUITA DE 30 DÍAS PERSISTENTE EN NUBE
        if (action === 'register_trial') {
            const cleanEmail = String(email || '').trim().toLowerCase();
            const cleanPass = String(password || '').trim();
            if (!cleanEmail || !cleanEmail.includes('@') || cleanPass.length < 4) {
                return res.status(400).json({ ok: false, error: 'Ingresa un correo válido y una contraseña de al menos 4 caracteres.' });
            }

            const existingList = await getClients();
            const existing = existingList.find(c => (c.email || '').toLowerCase() === cleanEmail);
            if (existing && existing.paymentStatus === 'paid' && !existing.isSuspended) {
                return res.status(409).json({ ok: false, error: 'Este correo ya cuenta con una suscripción activa. Inicia sesión con tu contraseña.' });
            }

            const now = Date.now();
            const trialEndMs = existing && existing.trialEndMs ? existing.trialEndMs : (now + 30 * 24 * 60 * 60 * 1000);
            const nextDueDate = new Date(trialEndMs).toISOString().split('T')[0];

            const savedClient = await upsertClient({
                id: existing ? existing.id : ('client_trial_' + now),
                agencyName: (agencyName || 'Agencia Wedding Planner').trim(),
                plannerName: (plannerName || agencyName || 'Wedding Planner').trim(),
                email: cleanEmail,
                phone: (phone || '').trim(),
                planTier: 'trial_30_days',
                billingCycle: 'trial',
                maxWeddings: 1,
                monthlyFee: 0,
                paymentStatus: now > trialEndMs ? 'trial_expired' : 'trial_30_days',
                isSuspended: now > trialEndMs,
                trialEndMs,
                nextDueDate,
                hasPermanentPassword: true,
                newPlainPassword: cleanPass,
                canSendWhatsApp: false,
                canDownloadReports: false,
                canViewReports: true,
                status: 'trial_30_days'
            });

            const token = createAuthToken({ role: 'planner', email: cleanEmail, clientId: savedClient.id });
            const weddings = await getWeddingsForOwner(cleanEmail);

            return res.status(200).json({
                ok: true,
                role: 'planner',
                token,
                client: sanitizeClientForResponse(savedClient),
                weddings
            });
        }

        // 3. CAMBIO DE CONTRASEÑA PERMANENTE EN SERVIDOR
        if (action === 'set_password') {
            const auth = extractRequestAuth(req);
            const targetEmail = String(email || (auth && auth.email) || '').trim().toLowerCase();
            const newPass = String(password || '').trim();
            if (!targetEmail || newPass.length < 4) {
                return res.status(400).json({ ok: false, error: 'Datos inválidos para actualizar contraseña.' });
            }
            if (!auth || (auth.role !== 'developer' && auth.email !== targetEmail)) {
                return res.status(403).json({ ok: false, error: 'No autorizado para modificar esta cuenta.' });
            }
            const clients = await getClients();
            const found = clients.find(c => (c.email || '').toLowerCase() === targetEmail);
            if (!found) return res.status(404).json({ ok: false, error: 'Cuenta no encontrada.' });

            const updated = await upsertClient({
                ...found,
                hasPermanentPassword: true,
                newPlainPassword: newPass,
                status: 'active'
            });
            return res.status(200).json({ ok: true, client: sanitizeClientForResponse(updated) });
        }

        // 4. LOGIN UNIFICADO (MASTER DEV / PAREJA / WEDDING PLANNER)
        const rawUser = String(user || email || '').trim().toLowerCase();
        const rawPass = String(password || pin || '').trim();

        if (!rawUser || !rawPass) {
            return res.status(400).json({ ok: false, error: 'Ingresa tu usuario/correo y contraseña.' });
        }

        const rlKey = getRateLimitKey(req, rawUser);
        const rl = checkRateLimit(rlKey);
        if (rl.blocked) {
            return res.status(429).json({ ok: false, error: rl.message });
        }

        // 4A. MASTER DEVELOPER LOGIN
        const devCreds = getMasterDevCredentials();
        if (rawUser === devCreds.email) {
            if (!devCreds.password || !verifyPassword(rawPass, devCreds.password)) {
                recordFailedAttempt(rlKey);
                return res.status(401).json({ ok: false, error: '❌ Contraseña incorrecta. Verifica tus datos de acceso.' });
            }
            clearAttempts(rlKey);
            const token = createAuthToken({ role: 'developer', email: devCreds.email });
            const clients = (await getClients()).map(sanitizeClientForResponse);
            const payments = await getPayments();
            const cloudWeddings = await getAllCloudWeddings();
            return res.status(200).json({
                ok: true,
                role: 'developer',
                email: devCreds.email,
                token,
                clients,
                payments,
                weddings: cloudWeddings
            });
        }

        // 4B. WEDDING PLANNER LOGIN (si contiene '@' o existe en clients.json)
        const clients = await getClients();
        const clientMatch = clients.find(c => (c.email || '').toLowerCase() === rawUser);
        if (clientMatch) {
            const validMain = verifyPassword(rawPass, clientMatch.passwordHash) ||
                              verifyPassword(rawPass.toUpperCase(), clientMatch.passwordHash);
            const hasValidRecovery = Boolean(
                clientMatch.recoveryPasswordHash &&
                clientMatch.recoveryExpiresAt &&
                Date.now() <= Number(clientMatch.recoveryExpiresAt) &&
                verifyPassword(rawPass, clientMatch.recoveryPasswordHash)
            );
            if (!validMain && !hasValidRecovery) {
                recordFailedAttempt(rlKey);
                return res.status(401).json({
                    ok: false,
                    error: `❌ Contraseña incorrecta para ${clientMatch.email}. Haz clic en "¿Olvidaste tu contraseña?" para recuperarla.`
                });
            }
            clearAttempts(rlKey);

            if (hasValidRecovery && !validMain) {
                clientMatch.passwordHash = clientMatch.recoveryPasswordHash;
                clientMatch.recoveryPasswordHash = '';
                clientMatch.recoveryExpiresAt = 0;
                clientMatch.hasPermanentPassword = true;
                await upsertClient(clientMatch);
            }

            // Evaluar expiración de prueba de 30 días en servidor
            const isTrial = clientMatch.paymentStatus === 'trial_30_days' || clientMatch.paymentStatus === 'trial_15_days' || clientMatch.planTier === 'trial_30_days';
            if (isTrial && clientMatch.trialEndMs && Date.now() > Number(clientMatch.trialEndMs)) {
                clientMatch.paymentStatus = 'trial_expired';
                clientMatch.isSuspended = true;
                await upsertClient(clientMatch);
            }

            const token = createAuthToken({ role: 'planner', email: clientMatch.email, clientId: clientMatch.id });
            const weddings = await getWeddingsForOwner(clientMatch.email);

            return res.status(200).json({
                ok: true,
                role: 'planner',
                token,
                client: sanitizeClientForResponse(clientMatch),
                weddings
            });
        }

        // 4C. COUPLE PORTAL LOGIN (acceso directo para novios en la nube + demos)
        const slugInput = normalizeSlug(rawUser);
        const wIndex = await getWeddingsIndex();
        let matchedWeddingMeta = Object.values(wIndex).find(m =>
            m.id.toLowerCase() === rawUser ||
            normalizeSlug(m.coupleUser) === slugInput ||
            normalizeSlug(m.couple) === slugInput
        );

        if (matchedWeddingMeta) {
            const fullWedding = await getWedding(matchedWeddingMeta.id);
            const validCouplePass = (fullWedding && fullWedding.couplePass && verifyPassword(rawPass, fullWedding.couplePass)) ||
                                    (matchedWeddingMeta.couplePassHash && verifyPassword(rawPass, matchedWeddingMeta.couplePassHash));
            if (!validCouplePass) {
                return res.status(401).json({ ok: false, error: '❌ Contraseña incorrecta para el Portal de Novios.' });
            }
            const token = createAuthToken({ role: 'couple', weddingId: matchedWeddingMeta.id, user: rawUser });
            return res.status(200).json({
                ok: true,
                role: 'couple',
                token,
                weddingId: matchedWeddingMeta.id,
                wedding: fullWedding
            });
        }

        // Fallback a parejas demo integradas
        const demoCouple = BUILTIN_DEMO_COUPLES[slugInput] || BUILTIN_DEMO_COUPLES[rawUser];
        if (demoCouple) {
            if (rawPass !== demoCouple.pass) {
                return res.status(401).json({ ok: false, error: '❌ Contraseña incorrecta para el acceso de los novios.' });
            }
            const token = createAuthToken({ role: 'couple', weddingId: demoCouple.id, user: rawUser });
            return res.status(200).json({
                ok: true,
                role: 'couple',
                token,
                weddingId: demoCouple.id,
                couple: demoCouple.couple
            });
        }

        return res.status(401).json({
            ok: false,
            error: `❌ Credenciales no reconocidas para "${rawUser}". Verifica tu correo/usuario y contraseña.`
        });
    } catch (err) {
        console.error('[API /api/auth error]:', err);
        return res.status(500).json({ ok: false, error: 'Error interno de autenticación.' });
    }
};
