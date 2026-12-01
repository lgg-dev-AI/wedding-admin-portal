// ==========================================================================
// PASEBODA SERVER-SIDE AUTHENTICATION & PASSWORD SECURITY (lib/auth.js)
// Cero credenciales expuestas en el navegador · Tokens HMAC-SHA256
// ==========================================================================

const crypto = require('crypto');

function getAuthSecret() {
    return process.env.AUTH_TOKEN_SECRET || process.env.STRIPE_LIVE_KEY || 'paseboda-fallback-dev-secret-change-in-prod';
}

function getMasterDevCredentials() {
    return {
        email: (process.env.MASTER_DEV_EMAIL || 'antigravitywebstudio@hotmail.com').trim().toLowerCase(),
        password: (process.env.MASTER_DEV_PASSWORD || '').trim()
    };
}

function hashPassword(plainPassword) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
    return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plainPassword, storedHashOrPlain) {
    if (!plainPassword || !storedHashOrPlain) return false;
    const candidate = String(plainPassword).trim();
    const stored = String(storedHashOrPlain).trim();

    if (stored.startsWith('scrypt$')) {
        const parts = stored.split('$');
        if (parts.length !== 3) return false;
        const [, salt, hexHash] = parts;
        const derived = crypto.scryptSync(candidate, salt, 64);
        const expected = Buffer.from(hexHash, 'hex');
        if (derived.length !== expected.length) return false;
        return crypto.timingSafeEqual(derived, expected);
    }

    // Compatibilidad transparente con contraseñas previas antes de re-hashear
    const a = Buffer.from(candidate, 'utf8');
    const b = Buffer.from(stored, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

function createAuthToken(payload, ttlSeconds = 60 * 60 * 12) {
    const nowSec = Math.floor(Date.now() / 1000);
    const data = {
        ...payload,
        iat: nowSec,
        exp: nowSec + ttlSeconds
    };
    const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
}

function verifyAuthToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;

    const expectedSig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
    const bufA = Buffer.from(sig, 'utf8');
    const bufB = Buffer.from(expectedSig, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
        return null;
    }

    try {
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        const nowSec = Math.floor(Date.now() / 1000);
        if (payload.exp && nowSec > payload.exp) return null;
        return payload;
    } catch (e) {
        return null;
    }
}

function extractRequestAuth(req) {
    const authHeader = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
    if (authHeader.startsWith('Bearer ')) {
        return verifyAuthToken(authHeader.slice(7).trim());
    }
    const headerToken = req.headers && req.headers['x-paseboda-token'];
    if (headerToken) {
        return verifyAuthToken(String(headerToken).trim());
    }
    return null;
}

module.exports = {
    getMasterDevCredentials,
    hashPassword,
    verifyPassword,
    createAuthToken,
    verifyAuthToken,
    extractRequestAuth
};
