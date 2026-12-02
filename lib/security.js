// ==========================================================================
// PASEBODA SECURITY & CORS HELPER (lib/security.js)
// ==========================================================================

const ALLOWED_ORIGINS = [
    'https://paseboda.com',
    'https://www.paseboda.com',
    'http://localhost:5178',
    'http://localhost:3000'
];

function applySecureHeaders(req, res, options = {}) {
    const { allowPublicCors = false, methods = 'GET, POST, OPTIONS' } = options;
    const origin = (req && req.headers && req.headers.origin) || '';

    if (allowPublicCors) {
        res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (ALLOWED_ORIGINS.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    } else {
        res.setHeader('Access-Control-Allow-Origin', 'https://paseboda.com');
    }

    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
}

function stripHtmlTags(str, maxLen = 200) {
    return String(str || '')
        .replace(/[<>]/g, '')
        .trim()
        .slice(0, maxLen);
}

function safeServerError(res, err, publicMessage = 'Error interno del servidor.') {
    console.error('[PaseBoda Security/API Error]:', err && err.message ? err.message : err);
    return res.status(500).json({ ok: false, success: false, error: publicMessage });
}

module.exports = {
    ALLOWED_ORIGINS,
    applySecureHeaders,
    stripHtmlTags,
    safeServerError
};
