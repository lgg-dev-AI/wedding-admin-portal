// ==========================================================================
// VERCEL SERVERLESS API: LIVE COLLABORATIVE WEDDING ALBUM RELAY (/api/album)
// Persistencia en la nube (lib/db.js) para cargas desde código QR en mesas
// ==========================================================================

const { getAlbumPhotos, saveAlbumPhotos } = require('../lib/db');

const DEMO_DEFAULT_PHOTOS = [
    {
        id: 'p1',
        personName: 'Mariana Garza',
        author: 'Mariana Garza (Mesa 4 - Amigos Universidad)',
        table: 'Mesa 4 - Amigos Universidad',
        time: 'Hace 10 min',
        url: 'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        caption: '¡La mejor entrada de los novios! Los queremos muchísimo ✨'
    },
    {
        id: 'p2',
        personName: 'Valeria & Diego',
        author: 'Valeria & Diego (Mesa 4 - Amigos Universidad)',
        table: 'Mesa 4 - Amigos Universidad',
        time: 'Hace 14 min',
        url: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?q=80&w=600',
        caption: '¡La Mesa 4 prendiendo la pista de baile desde el minuto uno! 🕺💃'
    },
    {
        id: 'p3',
        personName: 'Carlos Mendoza',
        author: 'Carlos Mendoza (Mesa 2 - Familia Novia)',
        table: 'Mesa 2 - Familia Novia',
        time: 'Hace 25 min',
        url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        caption: 'Brindis inolvidable por toda una vida juntos 🥂'
    }
];

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Paseboda-Token');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const weddingId = ((req.query && req.query.wedding) || (req.body && req.body.weddingId) || 'aura').toString().toLowerCase();
    const fallback = (weddingId === 'aura' || weddingId === 'riviera' || weddingId === 'camila' || weddingId === 'tuscany') ? DEMO_DEFAULT_PHOTOS : [];

    try {
        let list = await getAlbumPhotos(weddingId, fallback);

        if (req.method === 'GET') {
            return res.status(200).json({
                ok: true,
                weddingId,
                photos: list
            });
        }

        if (req.method === 'POST') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
            const { author, personName, table, caption, url, id } = body;

            if (!url) {
                return res.status(400).json({ ok: false, error: 'Missing photo url/data' });
            }

            const cleanTable = (table || 'Mesa 1 - Mesa de Honor').trim();
            const cleanPerson = (personName || (author ? author.replace(/\s*\(Mesa.*?\)\s*/i, '').trim() : 'Invitado')).trim();

            const newPhoto = {
                id: id || ('qr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
                personName: cleanPerson,
                author: (author || `${cleanPerson} (${cleanTable})`).trim(),
                table: cleanTable,
                time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) + ' hrs (En Vivo)',
                url,
                caption: (caption || '¡Compartiendo este gran momento! 📸✨').trim(),
                uploadedViaQr: true,
                createdAt: Date.now()
            };

            if (!list.some(p => p.id === newPhoto.id)) {
                list.unshift(newPhoto);
                if (list.length > 80) list = list.slice(0, 80);
                await saveAlbumPhotos(weddingId, list);
            }

            return res.status(200).json({
                ok: true,
                photo: newPhoto,
                photos: list
            });
        }

        if (req.method === 'DELETE') {
            const photoId = (req.query && req.query.id) || (req.body && req.body.id);
            if (photoId) {
                list = (list || []).filter(p => p.id !== photoId);
                await saveAlbumPhotos(weddingId, list);
            }
            return res.status(200).json({
                ok: true,
                photos: list
            });
        }

        return res.status(405).json({ ok: false, error: 'Method not allowed' });
    } catch (err) {
        return res.status(500).json({ ok: false, error: err.message });
    }
};
