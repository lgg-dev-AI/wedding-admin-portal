// ==========================================================================
// PASEBODA CLOUD PERSISTENCE ENGINE (lib/db.js)
// Soporta Vercel Private Blob Store (paseboda-db), Supabase REST y Disco Local
// ==========================================================================

const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./auth');

let vercelBlob = null;
try {
    vercelBlob = require('@vercel/blob');
} catch (e) {
    vercelBlob = null;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), '.data');

function isBlobConfigured() {
    return Boolean(
        vercelBlob &&
        (process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN))
    );
}

async function readCloudJson(docPath, defaultValue) {
    // 1. Vercel Private Cloud Store (paseboda-db)
    if (isBlobConfigured()) {
        try {
            const res = await vercelBlob.get(`db/${docPath}`, {
                access: 'private',
                useCache: false
            });
            if (!res || !res.stream) return defaultValue;
            const rawText = await new Response(res.stream).text();
            return JSON.parse(rawText);
        } catch (err) {
            const msg = String((err && err.message) || err || '');
            if (err && (err.name === 'BlobNotFoundError' || /not found|404|does not exist/i.test(msg))) {
                return defaultValue;
            }
            console.warn(`[DB] Cloud read fallback for ${docPath}:`, msg);
        }
    }

    // 2. Local Disk Fallback (.data/) for offline dev
    try {
        const fullLocal = path.join(LOCAL_DATA_DIR, docPath);
        if (fs.existsSync(fullLocal)) {
            return JSON.parse(fs.readFileSync(fullLocal, 'utf8'));
        }
    } catch (e) {
        console.warn(`[DB] Local read error for ${docPath}:`, e.message);
    }

    return defaultValue;
}

async function writeCloudJson(docPath, data) {
    const serialized = JSON.stringify(data, null, 2);

    // 1. Vercel Private Cloud Store (paseboda-db)
    if (isBlobConfigured()) {
        try {
            await vercelBlob.put(`db/${docPath}`, serialized, {
                access: 'private',
                addRandomSuffix: false,
                allowOverwrite: true,
                contentType: 'application/json'
            });
            return true;
        } catch (err) {
            console.warn(`[DB] Cloud write fallback for ${docPath}:`, err.message);
        }
    }

    // 2. Local Disk Fallback (.data/)
    try {
        const fullLocal = path.join(LOCAL_DATA_DIR, docPath);
        const dir = path.dirname(fullLocal);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fullLocal, serialized, 'utf8');
        return true;
    } catch (e) {
        console.error(`[DB] Local write error for ${docPath}:`, e.message);
        return false;
    }
}

function buildInitialClientsSeed() {
    return [
        {
            id: 'client_kt_events',
            agencyName: 'KT Events Planner',
            plannerName: 'KT Events Planner',
            email: 'kt.eventsplanner@gmail.com',
            phone: '+52 81 2219 9352',
            planTier: 'elite',
            billingCycle: 'year',
            maxWeddings: 15,
            monthlyFee: 0,
            billingCycleDay: 27,
            lastPaymentDate: '2026-11-27',
            nextDueDate: '2027-11-27',
            paymentStatus: 'paid',
            isSuspended: false,
            suspensionNotice: '',
            hasPermanentPassword: true,
            passwordHash: hashPassword('KTPLANNER'),
            createdAt: '2026-11-27',
            status: 'active',
            canSendWhatsApp: true,
            canDownloadReports: true,
            canViewReports: true
        },
        {
            id: 'client_aura',
            agencyName: 'Aura Weddings & Design',
            plannerName: 'Mariana Garza',
            email: 'mariana.garza@auraweddings.com',
            phone: '+52 81 8990 1122',
            planTier: 'intermediate',
            billingCycle: 'month',
            maxWeddings: 10,
            monthlyFee: 1990,
            billingCycleDay: 15,
            lastPaymentDate: '2026-11-15',
            nextDueDate: '2026-12-15',
            paymentStatus: 'paid',
            isSuspended: false,
            suspensionNotice: '',
            hasPermanentPassword: true,
            passwordHash: hashPassword('Mariana2027*'),
            createdAt: '2026-09-15',
            status: 'active',
            canSendWhatsApp: true,
            canDownloadReports: true,
            canViewReports: true
        },
        {
            id: 'client_atelier',
            agencyName: 'Atelier Event Architecture',
            plannerName: 'Valeria Sotomayor',
            email: 'valeria.eventos@atelier.mx',
            phone: '+52 55 4433 2211',
            planTier: 'elite',
            billingCycle: 'month',
            maxWeddings: 15,
            monthlyFee: 3290,
            billingCycleDay: 10,
            lastPaymentDate: '2026-11-10',
            nextDueDate: '2026-12-10',
            paymentStatus: 'due_72h',
            isSuspended: false,
            suspensionNotice: '',
            hasPermanentPassword: false,
            passwordHash: hashPassword('ELITE-9904'),
            createdAt: '2026-09-10',
            status: 'pending_setup',
            canSendWhatsApp: true,
            canDownloadReports: true,
            canViewReports: true
        }
    ];
}

function normalizeClientForStorage(c) {
    const copy = { ...c };
    copy.email = (copy.email || '').trim().toLowerCase();
    // Si viene contraseña en texto plano desde alta/cambio, convertirla a hash scrypt y no persistir texto plano
    const plainCandidate = copy.newPlainPassword || copy.permanentPassword || copy.tempPassword;
    if (plainCandidate && !String(plainCandidate).startsWith('scrypt$')) {
        copy.passwordHash = hashPassword(String(plainCandidate).trim());
    }
    delete copy.newPlainPassword;
    delete copy.permanentPassword;
    delete copy.tempPassword;
    return copy;
}

function sanitizeClientForResponse(c) {
    if (!c) return null;
    const copy = { ...c };
    delete copy.passwordHash;
    return copy;
}

async function getClients() {
    let list = await readCloudJson('clients.json', null);
    if (!Array.isArray(list) || list.length === 0) {
        list = buildInitialClientsSeed();
        await writeCloudJson('clients.json', list);
        return list;
    }

    // Garantizar que KT Events Planner esté presente en la base persistente
    if (!list.some(c => (c.email || '').toLowerCase() === 'kt.eventsplanner@gmail.com')) {
        const seed = buildInitialClientsSeed();
        list.unshift(seed[0]);
        await writeCloudJson('clients.json', list);
    }

    return list;
}

async function saveClients(clientsList) {
    const existing = await getClients();
    const existingByEmail = new Map(existing.map(c => [(c.email || '').toLowerCase(), c]));

    const normalized = (clientsList || []).map(item => {
        const email = (item.email || '').trim().toLowerCase();
        const prev = existingByEmail.get(email) || {};
        const merged = { ...prev, ...item, email };
        const clean = normalizeClientForStorage(merged);
        if (!clean.passwordHash && prev.passwordHash) {
            clean.passwordHash = prev.passwordHash;
        }
        return clean;
    });

    await writeCloudJson('clients.json', normalized);
    return normalized;
}

async function upsertClient(clientData) {
    const list = await getClients();
    const email = (clientData.email || '').trim().toLowerCase();
    const idx = list.findIndex(c => (c.email || '').toLowerCase() === email);

    let updated;
    if (idx >= 0) {
        const prev = list[idx];
        updated = normalizeClientForStorage({ ...prev, ...clientData, email });
        if (!updated.passwordHash && prev.passwordHash) updated.passwordHash = prev.passwordHash;
        list[idx] = updated;
    } else {
        updated = normalizeClientForStorage({
            id: clientData.id || ('client_' + Date.now()),
            createdAt: new Date().toISOString().split('T')[0],
            ...clientData,
            email
        });
        list.unshift(updated);
    }

    await writeCloudJson('clients.json', list);
    return updated;
}

async function getPayments() {
    return await readCloudJson('payments.json', []);
}

async function recordPayment(paymentEntry) {
    const list = await getPayments();
    const id = paymentEntry.id || ('pay_' + Date.now());
    if (!list.some(p => p.id === id)) {
        list.unshift({
            ...paymentEntry,
            id,
            date: paymentEntry.date || new Date().toISOString()
        });
        await writeCloudJson('payments.json', list);
    }
    return list;
}

function sanitizeId(rawId) {
    return String(rawId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function getWeddingsIndex() {
    return await readCloudJson('weddings_index.json', {});
}

async function getWedding(weddingId) {
    const cleanId = sanitizeId(weddingId);
    if (!cleanId) return null;
    return await readCloudJson(`weddings/${cleanId}.json`, null);
}

async function saveWedding(weddingId, weddingData, ownerEmail = '') {
    const cleanId = sanitizeId(weddingId || (weddingData && weddingData.id));
    if (!cleanId || !weddingData) return null;

    const index = await getWeddingsIndex();
    const prevMeta = index[cleanId] || {};
    const resolvedOwner = (ownerEmail || weddingData.ownerEmail || prevMeta.ownerEmail || '').trim().toLowerCase();

    const record = {
        ...weddingData,
        id: cleanId,
        ownerEmail: resolvedOwner,
        updatedAt: new Date().toISOString()
    };

    await writeCloudJson(`weddings/${cleanId}.json`, record);

    const coupleSlug = (record.coupleUser || record.couple || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

    index[cleanId] = {
        id: cleanId,
        ownerEmail: resolvedOwner,
        couple: record.couple || 'Boda PaseBoda',
        coupleUser: (record.coupleUser || coupleSlug || cleanId).toLowerCase().trim(),
        couplePassHash: record.couplePass ? hashPassword(record.couplePass) : (prevMeta.couplePassHash || hashPassword('boda2027')),
        updatedAt: record.updatedAt
    };

    await writeCloudJson('weddings_index.json', index);
    return record;
}

async function deleteWedding(weddingId) {
    const cleanId = sanitizeId(weddingId);
    if (!cleanId) return false;
    const index = await getWeddingsIndex();
    if (index[cleanId]) {
        delete index[cleanId];
        await writeCloudJson('weddings_index.json', index);
    }
    if (isBlobConfigured()) {
        try {
            await vercelBlob.del(`db/weddings/${cleanId}.json`);
        } catch (e) {}
    }
    return true;
}

async function getWeddingsForOwner(ownerEmail) {
    const cleanEmail = (ownerEmail || '').trim().toLowerCase();
    if (!cleanEmail) return [];
    const index = await getWeddingsIndex();
    const matchingIds = Object.values(index)
        .filter(meta => (meta.ownerEmail || '').toLowerCase() === cleanEmail)
        .map(meta => meta.id);

    const results = [];
    for (const id of matchingIds) {
        const w = await getWedding(id);
        if (w) results.push(w);
    }
    return results;
}

async function getAllCloudWeddings() {
    const index = await getWeddingsIndex();
    const results = [];
    for (const id of Object.keys(index)) {
        const w = await getWedding(id);
        if (w) results.push(w);
    }
    return results;
}

async function getRsvps(weddingId) {
    const cleanId = sanitizeId(weddingId || 'aleypablo').toLowerCase();
    return await readCloudJson(`rsvps/${cleanId}.json`, []);
}

async function saveRsvps(weddingId, rsvpList) {
    const cleanId = sanitizeId(weddingId || 'aleypablo').toLowerCase();
    await writeCloudJson(`rsvps/${cleanId}.json`, rsvpList);
    return rsvpList;
}

async function getAlbumPhotos(weddingId, defaultPhotos = []) {
    const cleanId = sanitizeId(weddingId || 'aura').toLowerCase();
    const existing = await readCloudJson(`album/${cleanId}.json`, null);
    if (existing === null) return defaultPhotos;
    return existing;
}

async function saveAlbumPhotos(weddingId, photos) {
    const cleanId = sanitizeId(weddingId || 'aura').toLowerCase();
    await writeCloudJson(`album/${cleanId}.json`, photos);
    return photos;
}

async function getRadarLocks(defaultLocks = []) {
    const locks = await readCloudJson('radar_locks.json', null);
    if (!Array.isArray(locks)) {
        await writeCloudJson('radar_locks.json', defaultLocks);
        return defaultLocks;
    }
    return locks;
}

async function saveRadarLocks(locks) {
    await writeCloudJson('radar_locks.json', locks);
    return locks;
}

async function isWebhookProcessed(eventId) {
    const cleanId = sanitizeId(eventId);
    if (!cleanId) return false;
    const entry = await readCloudJson(`webhooks/${cleanId}.json`, null);
    return Boolean(entry && entry.processedAt);
}

async function markWebhookProcessed(eventId, eventType, summary = {}) {
    const cleanId = sanitizeId(eventId);
    if (!cleanId) return false;
    return await writeCloudJson(`webhooks/${cleanId}.json`, {
        eventId,
        eventType,
        processedAt: new Date().toISOString(),
        ...summary
    });
}

module.exports = {
    isBlobConfigured,
    sanitizeClientForResponse,
    getClients,
    saveClients,
    upsertClient,
    getPayments,
    recordPayment,
    getWeddingsIndex,
    getWedding,
    saveWedding,
    deleteWedding,
    getWeddingsForOwner,
    getAllCloudWeddings,
    getRsvps,
    saveRsvps,
    getAlbumPhotos,
    saveAlbumPhotos,
    getRadarLocks,
    saveRadarLocks,
    isWebhookProcessed,
    markWebhookProcessed
};
