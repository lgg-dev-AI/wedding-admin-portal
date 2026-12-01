// ==========================================================================
// PASEBODA MULTI-DEVICE CLOUD SYNC CLIENT (scripts/cloud-sync.js)
// Sincroniza bodas, suscripciones, clientes y pagos con paseboda-db (/api/state)
// ==========================================================================

const PASEBODA_TOKEN_KEY = 'paseboda_auth_token';
const _weddingSyncTimers = {};

function getPasebodaAuthToken() {
    return sessionStorage.getItem(PASEBODA_TOKEN_KEY) || '';
}

function setPasebodaAuthToken(token) {
    if (token) {
        sessionStorage.setItem(PASEBODA_TOKEN_KEY, token);
    } else {
        sessionStorage.removeItem(PASEBODA_TOKEN_KEY);
    }
}

function applyHydratedPayload(payload) {
    if (!payload || !payload.ok) return;

    // 1. Master Developer: Clientes y Historial de Pagos
    if (Array.isArray(payload.clients)) {
        localStorage.setItem('antigravity_clients_db', JSON.stringify(payload.clients));
    }
    if (Array.isArray(payload.payments)) {
        localStorage.setItem('antigravity_payment_history', JSON.stringify(payload.payments));
    }

    // 2. Wedding Planner: Perfil de Suscripción y Bodas Propias
    if (payload.client && payload.client.email) {
        const c = payload.client;
        const emailLower = c.email.toLowerCase();
        // Actualizar registro local para lecturas síncronas de permisos
        try {
            const rawList = localStorage.getItem('antigravity_clients_db');
            let list = rawList ? JSON.parse(rawList) : [];
            list = list.filter(item => (item.email || '').toLowerCase() !== emailLower);
            list.unshift(c);
            localStorage.setItem('antigravity_clients_db', JSON.stringify(list));
        } catch (e) {}

        if (c.paymentStatus === 'paid' && c.planTier && c.planTier !== 'trial_30_days') {
            localStorage.setItem('wedding_subscription_tier', c.planTier);
            sessionStorage.removeItem('antigravity_demo_mode');
            sessionStorage.removeItem('antigravity_is_demo_trial');
            sessionStorage.removeItem('antigravity_is_trial');
        } else if (c.planTier === 'trial_30_days' || c.paymentStatus === 'trial_30_days') {
            localStorage.setItem('wedding_subscription_tier', 'trial_30_days');
            if (c.trialEndMs) {
                sessionStorage.setItem('antigravity_trial_end_ms', String(c.trialEndMs));
                localStorage.setItem('paseboda_client_trial_end_' + emailLower, String(c.trialEndMs));
            }
        }
    }

    // 3. Bodas en la nube (Planner o Developer)
    if (Array.isArray(payload.weddings)) {
        const byOwner = {};
        payload.weddings.forEach(w => {
            if (!w || !w.id) return;
            localStorage.setItem(`wp_enterprise_os_${w.id}`, JSON.stringify(w));
            const owner = (w.ownerEmail || (payload.client && payload.client.email) || '').toLowerCase();
            if (owner) {
                if (!byOwner[owner]) byOwner[owner] = [];
                if (!byOwner[owner].includes(w.id)) byOwner[owner].push(w.id);
            }
        });

        // Combinar IDs en la nube con cualquier boda local aún no subida
        Object.keys(byOwner).forEach(owner => {
            const key = `wp_weddings_by_planner_${owner}`;
            let existingIds = [];
            try { existingIds = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
            const merged = Array.from(new Set([...byOwner[owner], ...existingIds]));
            localStorage.setItem(key, JSON.stringify(merged));
        });
    }

    // 4. Boda única para Portal de Novios
    if (payload.wedding && payload.wedding.id) {
        localStorage.setItem(`wp_enterprise_os_${payload.wedding.id}`, JSON.stringify(payload.wedding));
        localStorage.setItem('wp_active_wedding_id', payload.wedding.id);
    }
}

async function hydrateFromServer() {
    const token = getPasebodaAuthToken();
    if (!token) return null;

    try {
        const res = await fetch('/api/state?resource=bootstrap', {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data && data.ok) {
            applyHydratedPayload(data);
            if (typeof populateWeddingSelectorForUser === 'function') populateWeddingSelectorForUser();
            if (typeof renderClientsDashboard === 'function' && sessionStorage.getItem('antigravity_user_role') === 'developer') {
                renderClientsDashboard();
            }
            if (typeof renderDashboard === 'function') renderDashboard();
        }
        return data;
    } catch (err) {
        console.warn('[CloudSync] Bootstrap offline notice:', err.message);
        return null;
    }
}

function syncWeddingToCloud(weddingId, weddingData) {
    const token = getPasebodaAuthToken();
    if (!token || !weddingId || !weddingData) return;

    // Ignorar guardado en la nube si el usuario está en modo demo sin autenticar
    if (sessionStorage.getItem('antigravity_demo_mode') === 'true') return;

    if (_weddingSyncTimers[weddingId]) {
        clearTimeout(_weddingSyncTimers[weddingId]);
    }

    _weddingSyncTimers[weddingId] = setTimeout(async () => {
        try {
            const activeEmail = (sessionStorage.getItem('antigravity_user_email') || sessionStorage.getItem('antigravity_logged_user') || '').toLowerCase();
            const payload = {
                ...weddingData,
                id: weddingId,
                ownerEmail: weddingData.ownerEmail || activeEmail
            };
            await fetch('/api/state', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    resource: 'wedding',
                    weddingId,
                    wedding: payload
                })
            });
        } catch (err) {
            console.warn('[CloudSync] Error sincronizando boda:', err.message);
        }
    }, 350);
}

async function deleteWeddingFromCloud(weddingId) {
    const token = getPasebodaAuthToken();
    if (!token || !weddingId) return;
    try {
        await fetch(`/api/state?resource=wedding&id=${encodeURIComponent(weddingId)}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
    } catch (e) {}
}

async function syncClientsToCloud(clientsList) {
    const token = getPasebodaAuthToken();
    if (!token || sessionStorage.getItem('antigravity_user_role') !== 'developer') return;
    try {
        await fetch('/api/state', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                resource: 'clients',
                clients: clientsList
            })
        });
    } catch (err) {
        console.warn('[CloudSync] Error sincronizando clientes:', err.message);
    }
}

async function syncSingleClientToCloud(clientObj) {
    const token = getPasebodaAuthToken();
    if (!token || sessionStorage.getItem('antigravity_user_role') !== 'developer') return;
    try {
        await fetch('/api/state', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                resource: 'clients',
                client: clientObj
            })
        });
    } catch (err) {
        console.warn('[CloudSync] Error guardando cliente:', err.message);
    }
}

window.PASEBODA_CLOUD = {
    getToken: getPasebodaAuthToken,
    setToken: setPasebodaAuthToken,
    applyHydratedPayload,
    hydrateFromServer,
    syncWeddingToCloud,
    deleteWeddingFromCloud,
    syncClientsToCloud,
    syncSingleClientToCloud
};
