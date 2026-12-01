// ==========================================================================
// PASEBODA OFFICIAL PLANS CATALOG & STRIPE HELPERS (lib/plans.js)
// Fuente única de verdad en servidor para evitar manipulación de montos
// ==========================================================================

const https = require('https');

const OFFICIAL_PLANS = {
    intermediate: {
        key: 'intermediate',
        baseTier: 'intermediate',
        name: 'Plan Signature Pro (1-10 Bodas · Mensual)',
        amount: 1990,
        currency: 'mxn',
        mode: 'subscription',
        interval: 'month',
        maxWeddings: 10,
        durationDays: 30
    },
    intermediate_annual: {
        key: 'intermediate_annual',
        baseTier: 'intermediate',
        name: 'Plan Signature Pro (1-10 Bodas · Anual · 2 Meses Gratis)',
        amount: 19900,
        currency: 'mxn',
        mode: 'subscription',
        interval: 'year',
        maxWeddings: 10,
        durationDays: 365
    },
    elite: {
        key: 'elite',
        baseTier: 'elite',
        name: 'Plan Atelier Elite (1-15 Bodas · Marca Blanca · Mensual)',
        amount: 3290,
        currency: 'mxn',
        mode: 'subscription',
        interval: 'month',
        maxWeddings: 15,
        durationDays: 30
    },
    elite_annual: {
        key: 'elite_annual',
        baseTier: 'elite',
        name: 'Plan Atelier Elite (1-15 Bodas · Marca Blanca · Anual · 2 Meses Gratis)',
        amount: 32900,
        currency: 'mxn',
        mode: 'subscription',
        interval: 'year',
        maxWeddings: 15,
        durationDays: 365
    },
    single_wedding: {
        key: 'single_wedding',
        baseTier: 'single_wedding',
        name: 'Pase Boda Única (1 Evento Exclusivo · 12 Meses)',
        amount: 4820,
        currency: 'mxn',
        mode: 'payment',
        interval: null,
        maxWeddings: 1,
        durationDays: 365
    }
};

function getPlanByKey(planKey) {
    return OFFICIAL_PLANS[planKey] || null;
}

function getStripeSecretKey() {
    return (process.env.STRIPE_LIVE_KEY || process.env.STRIPE_SECRET_KEY || '').trim();
}

function stripeRequest(method, pathEndpoint, formParams = null) {
    const secretKey = getStripeSecretKey();
    if (!secretKey) {
        return Promise.reject(new Error('STRIPE_LIVE_KEY no está configurada en las variables de entorno de Vercel.'));
    }

    return new Promise((resolve, reject) => {
        const bodyStr = formParams ? new URLSearchParams(formParams).toString() : '';
        const headers = {
            'Authorization': `Bearer ${secretKey}`
        };
        if (method === 'POST') {
            headers['Content-Type'] = 'application/x-www-form-urlencoded';
            headers['Content-Length'] = Buffer.byteLength(bodyStr);
        }

        const req = https.request({
            hostname: 'api.stripe.com',
            port: 443,
            path: pathEndpoint,
            method,
            headers
        }, (res) => {
            let raw = '';
            res.on('data', chunk => raw += chunk);
            res.on('end', () => {
                try {
                    resolve({ statusCode: res.statusCode, data: JSON.parse(raw) });
                } catch (e) {
                    resolve({ statusCode: res.statusCode, data: { raw } });
                }
            });
        });

        req.on('error', err => reject(err));
        if (method === 'POST' && bodyStr) req.write(bodyStr);
        req.end();
    });
}

module.exports = {
    OFFICIAL_PLANS,
    getPlanByKey,
    getStripeSecretKey,
    stripeRequest
};
