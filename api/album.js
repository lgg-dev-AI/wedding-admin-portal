// ==========================================================================
// VERCEL SERVERLESS API: LIVE COLLABORATIVE WEDDING ALBUM RELAY (/api/album)
// Persistencia en la nube (lib/db.js) para cargas desde código QR en mesas
// ==========================================================================

const { getAlbumPhotos, saveAlbumPhotos, getWedding } = require('../lib/db');
const { extractRequestAuth } = require('../lib/auth');
const { applySecureHeaders, stripHtmlTags, safeServerError } = require('../lib/security');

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
    applySecureHeaders(req, res, { allowPublicCors: req.method === 'GET' || req.method === 'POST' || req.method === 'OPTIONS', methods: 'GET, POST, DELETE, OPTIONS' });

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

            const urlStr = String(url).trim();
            const isSafeDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(urlStr);
            const isSafeHttps = /^https:\/\/[^\s"'<>]+$/i.test(urlStr);
            if (!isSafeDataImage && !isSafeHttps) {
                return res.status(400).json({ ok: false, error: 'Formato de imagen no permitido. Solo JPEG, PNG, WEBP o URL HTTPS.' });
            }
            if (urlStr.length > 2000000) {
                return res.status(413).json({ ok: false, error: 'La imagen excede el tamaño máximo permitido (2 MB).' });
            }

            const cleanTable = stripHtmlTags(table || 'Mesa 1 - Mesa de Honor', 80);
            const rawPerson = personName || (author ? String(author).replace(/\s*\(Mesa.*?\)\s*/i, '').trim() : 'Invitado');
            const cleanPerson = stripHtmlTags(rawPerson, 80) || 'Invitado';

            const newPhoto = {
                id: id || ('qr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
                personName: cleanPerson,
                author: stripHtmlTags(author || `${cleanPerson} (${cleanTable})`, 140),
                table: cleanTable,
                time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) + ' hrs (En Vivo)',
                url: urlStr,
                caption: stripHtmlTags(caption || '¡Compartiendo este gran momento! 📸✨', 240),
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
            const auth = extractRequestAuth(req);
            if (!auth) {
                return res.status(401).json({ ok: false, error: 'Se requiere sesión autenticada para eliminar fotos.' });
            }
            const cloudWedding = await getWedding(weddingId);
            if (auth.role === 'planner' && cloudWedding && cloudWedding.ownerEmail && cloudWedding.ownerEmail.toLowerCase() !== (auth.email || '').toLowerCase()) {
                return res.status(403).json({ ok: false, error: 'No tienes permiso para moderar este álbum.' });
            }
            if (auth.role === 'couple' && auth.weddingId && auth.weddingId.toLowerCase() !== weddingId) {
                return res.status(403).json({ ok: false, error: 'Acceso restringido a tu boda asignada.' });
            }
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
        return safeServerError(res, err, 'Error interno al procesar álbum.');
    }
};
