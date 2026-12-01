// ==========================================================================
// GENERADOR OFICIAL DEL KIT DE BIENVENIDA PASEBODA (scripts/build-welcome-kit.js)
// Produce:
//   1. kit-bienvenida/Plantilla_Invitados_PaseBoda.csv
//   2. kit-bienvenida/Plantilla_Invitados_PaseBoda.xlsx
//   3. kit-bienvenida/Guia_Completa_PaseBoda.pptx (11 diapositivas ejecutivas 16:9)
// ==========================================================================

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const PptxGenJS = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'kit-bienvenida');

if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
}

// =========================================================================
// 1. PLANTILLA OFICIAL CSV Y EXCEL (.XLSX) — 7 COLUMNAS EXACTAS
// =========================================================================
const HEADERS = [
    'Nombre Completo',
    'Telefono WhatsApp',
    'Pases',
    'Acompañante',
    'Menu',
    'Alergias',
    'Mesa Opcional'
];

const SAMPLE_ROWS = [
    ['Lic. Roberto Cantú', '8115203344', 2, 'Sra. Marcela de Cantú', 'Filete de Res', 'Ninguna', 'Mesa 1'],
    ['Dr. Fernando Villalobos', '5512345678', 1, '', 'Salmón Glaseado', 'Sin Gluten', 'Mesa 2'],
    ['Arq. Lucía Garza', '8187654321', 2, 'Ing. Pablo Garza', '', '', ''],
    ['Fam. Mendoza Ruiz', '3319876543', 4, '', '', '', ''],
    ['Ing. Sofía Elizondo', '8123456789', 2, 'Lic. Andrés Treviño', 'Vegetariano', 'Nueces', 'Mesa 3']
];

function buildTemplates() {
    // A) CSV con BOM UTF-8 para abrir limpio con acentos en Excel Windows/Mac
    const csvLines = [
        HEADERS.join(','),
        ...SAMPLE_ROWS.map(row => row.map(cell => {
            const s = String(cell ?? '');
            return s.includes(',') ? `"${s.replace(/"/g, '""')}"` : s;
        }).join(','))
    ];
    const csvPath = path.join(OUT_DIR, 'Plantilla_Invitados_PaseBoda.csv');
    fs.writeFileSync(csvPath, '\uFEFF' + csvLines.join('\r\n'), 'utf8');
    console.log('✓ Generado:', csvPath);

    // B) Excel nativo .XLSX (Hoja 1: Invitados | Hoja 2: Guía de Llenado)
    const wb = XLSX.utils.book_new();
    const wsInvitados = XLSX.utils.aoa_to_sheet([HEADERS, ...SAMPLE_ROWS]);
    wsInvitados['!cols'] = [
        { wch: 28 }, // Nombre Completo
        { wch: 18 }, // Telefono WhatsApp
        { wch: 10 }, // Pases
        { wch: 26 }, // Acompañante
        { wch: 18 }, // Menu
        { wch: 18 }, // Alergias
        { wch: 16 }  // Mesa Opcional
    ];
    XLSX.utils.book_append_sheet(wb, wsInvitados, 'Invitados');

    const guideRows = [
        ['GUÍA RÁPIDA DE LLENADO — PADRÓN DE INVITADOS PASEBODA'],
        [''],
        ['Columna', '¿Obligatoria?', 'Instrucciones Prácticas'],
        ['Nombre Completo', 'SÍ', 'Nombre del invitado titular o de la familia (ej. Fam. Garza Morales o Lic. Roberto Cantú).'],
        ['Telefono WhatsApp', 'Recomendado', '10 dígitos para México (ej. 8115203344) o con lada internacional (+1, +34). El sistema evita duplicados automáticamente.'],
        ['Pases', 'SÍ (default 1)', 'Número entero de lugares reservados para esa invitación (ej. 1, 2, 4).'],
        ['Acompañante', 'Opcional', 'Puedes dejarlo en blanco; el invitado podrá confirmarlo al responder su invitación web interactiva.'],
        ['Menu', 'Opcional', 'Déjalo en blanco si el comensal elegirá en su RSVP, o escribe Filete, Salmón, Risotto, Vegetariano o Infantil.'],
        ['Alergias', 'Opcional', 'Restricciones alimentarias para la Ficha Técnica de Cocina (ej. Sin Gluten, Mariscos, Nueces, Ninguna).'],
        ['Mesa Opcional', 'Opcional', 'Si aún no asignas mesas déjalo vacío (entrarán como Pendientes para convocatoria). Si indicas Mesa 1, se sentarán en automático.']
    ];
    const wsGuia = XLSX.utils.aoa_to_sheet(guideRows);
    wsGuia['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 88 }];
    XLSX.utils.book_append_sheet(wb, wsGuia, 'Instrucciones_Uso');

    const xlsxPath = path.join(OUT_DIR, 'Plantilla_Invitados_PaseBoda.xlsx');
    XLSX.writeFile(wb, xlsxPath);
    console.log('✓ Generado:', xlsxPath);
}

// =========================================================================
// 2. PRESENTACIÓN EJECUTIVA GUIA_COMPLETA_PASEBODA.PPTX (16:9 WIDESCREEN)
// =========================================================================
async function buildPresentation() {
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 inches
    pptx.author = 'PaseBoda · Antigravity Web Studio';
    pptx.company = 'PaseBoda';
    pptx.subject = 'Guía Maestra Operativa y Kit de Bienvenida';
    pptx.title = 'Guía Completa PaseBoda — Plataforma Oficial para Wedding Planners & Novios';

    const C = {
        NAVY: '0F172A',
        NAVY_CARD: '1E293B',
        GOLD: 'C5A059',
        GOLD_LIGHT: 'FDE68A',
        EMERALD: '10B981',
        BLUE: '0284C7',
        LIGHT_BG: 'F8FAFC',
        WHITE: 'FFFFFF',
        TEXT_DARK: '0F172A',
        TEXT_MUTED: '475569',
        BORDER: 'CBD5E1'
    };

    const addHeaderBar = (slide, tag, titleText) => {
        slide.background = { color: C.LIGHT_BG };
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.05, fill: { color: C.NAVY } });
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 1.05, w: 13.33, h: 0.05, fill: { color: C.GOLD } });
        slide.addText(tag.toUpperCase(), {
            x: 0.6, y: 0.16, w: 9, h: 0.25,
            fontSize: 9.5, bold: true, color: C.GOLD, charSpacing: 2, fontFace: 'Arial'
        });
        slide.addText(titleText, {
            x: 0.6, y: 0.42, w: 11.5, h: 0.48,
            fontSize: 21, bold: true, color: C.WHITE, fontFace: 'Georgia'
        });
        slide.addText('paseboda.com', {
            x: 11.2, y: 0.36, w: 1.6, h: 0.3,
            fontSize: 10, bold: true, color: C.GOLD_LIGHT, align: 'right', fontFace: 'Arial'
        });
    };

    const addFooter = (slide, pageNum) => {
        slide.addText(`PaseBoda · Guía Oficial de Operación   |   Página ${pageNum}`, {
            x: 0.6, y: 7.1, w: 12.1, h: 0.25,
            fontSize: 8.5, color: C.TEXT_MUTED, align: 'right', fontFace: 'Arial'
        });
    };

    const shot = (name) => {
        const p = path.join(ROOT, name);
        return fs.existsSync(p) ? p : null;
    };

    // --- SLIDE 1: PORTADA DE GALA ---
    {
        const s = pptx.addSlide();
        s.background = { color: C.NAVY };
        s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.1, fill: { color: C.GOLD } });
        s.addText('KIT OFICIAL DE BIENVENIDA & MANUAL OPERATIVO', {
            x: 0.8, y: 1.1, w: 7.2, h: 0.35,
            fontSize: 11, bold: true, color: C.GOLD, charSpacing: 2.5, fontFace: 'Arial'
        });
        s.addText('PaseBoda\nControl Central para Wedding Planners & Novios', {
            x: 0.8, y: 1.6, w: 6.4, h: 2.1,
            fontSize: 32, bold: true, color: C.WHITE, fontFace: 'Georgia', lineSpacingMultiple: 1.15
        });
        s.addText('Domina de principio a fin la convocatoria oficial por WhatsApp Meta Cloud API, el acomodo interactivo de mesas 2D, finanzas, contratos y el check-in QR en vivo para el Día D.', {
            x: 0.8, y: 3.9, w: 6.1, h: 1.1,
            fontSize: 13, color: 'CBD5E1', fontFace: 'Arial', lineSpacingMultiple: 1.3
        });
        s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 5.35, w: 4.3, h: 0.65, fill: { color: C.EMERALD }, rectRadius: 0.1 });
        s.addText('Portal Activo: https://paseboda.com', {
            x: 0.95, y: 5.48, w: 4.0, h: 0.4,
            fontSize: 13, bold: true, color: C.WHITE, align: 'center', fontFace: 'Arial'
        });

        const imgDash = shot('demo-shot-1-dashboard.png');
        if (imgDash) {
            s.addShape(pptx.ShapeType.roundRect, { x: 7.35, y: 1.35, w: 5.4, h: 4.7, fill: { color: C.NAVY_CARD }, line: { color: C.GOLD, width: 1.5 }, rectRadius: 0.12 });
            s.addImage({ path: imgDash, x: 7.5, y: 1.5, w: 5.1, h: 4.4 });
        }
    }

    // --- SLIDE 2: ARQUITECTURA DE ROLES Y FLUJO DE ACCESO ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '1. Ecosistema B2B2C', 'Roles Aislados y Colaboración con tus Parejas');
        const cards = [
            {
                title: '👑 Vista Wedding Planner',
                accent: C.GOLD,
                bullets: [
                    '• Gestión multi-boda (hasta 10 en Signature Pro y 15 en Atelier Elite).',
                    '• Acceso total a Proveedores, Anticipos, Contratos, Barra Libre y Dossiers PDF.',
                    '• Control maestro de envíos oficiales por WhatsApp (individuales, masivos y programados).',
                    '• Botón instantáneo para previsualizar exactamente lo que ven tus novios.'
                ]
            },
            {
                title: '👰🤵 Portal Directo de Novios',
                accent: C.BLUE,
                bullets: [
                    '• Acceso propio con usuario y contraseña personalizados desde Configuración.',
                    '• Ven en tiempo real sus confirmaciones RSVP, pases, alergias y mensajes.',
                    '• Acomodan invitados en el Plano 2D, aprueban SPEI y curan su Playlist DJ.',
                    '• Blindaje estricto: jamás ven costos internos de proveedores ni tu facturación.'
                ]
            },
            {
                title: '📱 Staff & Hostess en Puerta',
                accent: C.EMERALD,
                bullets: [
                    '• Operación en vivo el Día D desde celular o tablet en recepción.',
                    '• Escaneo de pases QR para validar identidad, pases autorizados y mesa asignada.',
                    '• Prevención total de accesos no registrados y monitoreo de aforo ingresado.',
                    '• Cronograma minuto a minuto sincronizado para proveedores y staff.'
                ]
            }
        ];
        cards.forEach((c, idx) => {
            const x = 0.6 + idx * 4.12;
            s.addShape(pptx.ShapeType.roundRect, { x, y: 1.45, w: 3.88, h: 5.3, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
            s.addShape(pptx.ShapeType.rect, { x, y: 1.45, w: 3.88, h: 0.12, fill: { color: c.accent } });
            s.addText(c.title, { x: x + 0.22, y: 1.72, w: 3.44, h: 0.45, fontSize: 15.5, bold: true, color: C.TEXT_DARK, fontFace: 'Georgia' });
            s.addText(c.bullets.join('\n\n'), { x: x + 0.22, y: 2.3, w: 3.44, h: 4.2, fontSize: 11.2, color: C.TEXT_MUTED, fontFace: 'Arial', valign: 'top', lineSpacingMultiple: 1.2 });
        });
        addFooter(s, 2);
    }

    // --- SLIDE 3: RUTA DE ÉXITO PASO A PASO ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '2. Metodología Operativa', 'Cómo Arrancar una Boda desde Cero en 5 Pasos');
        const steps = [
            ['Paso 1 · Crear Evento', 'Haz clic en "+ Nueva Boda" en la barra superior. Define nombres de la pareja, fecha, recinto, meta de invitados y URL de su invitación web.'],
            ['Paso 2 · Cargar Padrón Excel', 'Entra a "Convocatoria & Envíos WhatsApp" → "Importar Excel / CSV". Sube la plantilla adjunta en este Kit con tus familias y pases reservados.'],
            ['Paso 3 · Enviar WhatsApp Oficial', 'Selecciona la etapa (Invitación Oficial, Recordatorio RSVP o Pase de Mesa) y despacha con 1 clic o programa fecha y hora con blindaje anti-colisión.'],
            ['Paso 4 · Mesas 2D & Banquete', 'Sincroniza las respuestas RSVP web, arrastra a las familias confirmadas a sus mesas en el Plano 2D y exporta la Ficha de Cocina (menús y alergias).'],
            ['Paso 5 · Ejecución Día D', 'Imprime los QRs del Álbum Colaborativo para mesas, comparte la Escaleta Minuto a Minuto y activa el Escáner Hostess en la recepción.']
        ];
        steps.forEach((st, i) => {
            const y = 1.38 + i * 1.08;
            s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y, w: 12.13, h: 0.94, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.1 });
            s.addShape(pptx.ShapeType.roundRect, { x: 0.78, y: y + 0.18, w: 2.65, h: 0.58, fill: { color: C.NAVY }, rectRadius: 0.08 });
            s.addText(st[0], { x: 0.85, y: y + 0.25, w: 2.5, h: 0.42, fontSize: 12, bold: true, color: C.GOLD_LIGHT, align: 'center', fontFace: 'Arial' });
            s.addText(st[1], { x: 3.65, y: y + 0.16, w: 8.85, h: 0.62, fontSize: 11.5, color: C.TEXT_DARK, valign: 'middle', fontFace: 'Arial' });
        });
        addFooter(s, 3);
    }

    // --- SLIDE 4: TORRE DE CONTROL & KANBAN ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '3. Dirección Ejecutiva', 'Torre de Control (Dashboard) & Tablero Kanban');
        const img = shot('demo-shot-1-dashboard.png');
        if (img) s.addImage({ path: img, x: 0.6, y: 1.4, w: 6.7, h: 5.3 });
        s.addShape(pptx.ShapeType.roundRect, { x: 7.55, y: 1.4, w: 5.18, h: 5.3, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
        s.addText('Control 360° en una sola vista', { x: 7.85, y: 1.65, w: 4.6, h: 0.4, fontSize: 16, bold: true, color: C.NAVY, fontFace: 'Georgia' });
        s.addText([
            '• Cuenta regresiva automática de producción, fecha límite de RSVP y corte definitivo de banquete.',
            '• Semáforos accionables: familias pendientes de envío, confirmados sin silla asignada y comprobantes SPEI por validar.',
            '• Desglose gastronómico en tiempo real por platillo y restricciones alérgicas.',
            '• CRM de Actividades (Kanban): arrastra tareas por columna (Pendiente, En Curso, Completado) desde 12 meses antes hasta el evento.',
            '• Botón "Reporte PDF": genera el Dossier Ejecutivo listo para junta con los novios o el recinto.'
        ].join('\n\n'), { x: 7.85, y: 2.2, w: 4.6, h: 4.2, fontSize: 11, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial' });
        addFooter(s, 4);
    }

    // --- SLIDE 5: IMPORTADOR EXCEL/CSV Y WHATSAPP META CLOUD API ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '4. Convocatoria & RSVP', 'Importación Excel/CSV y Envíos WhatsApp Oficial');
        const img = shot('demo-shot-5-dispatch.png');
        if (img) s.addImage({ path: img, x: 0.6, y: 1.4, w: 6.5, h: 5.3 });
        s.addShape(pptx.ShapeType.roundRect, { x: 7.35, y: 1.4, w: 5.38, h: 5.3, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
        s.addText('7 Columnas de la Plantilla Oficial:', { x: 7.62, y: 1.62, w: 4.9, h: 0.35, fontSize: 14.5, bold: true, color: C.NAVY, fontFace: 'Georgia' });
        s.addText('Nombre Completo | Telefono WhatsApp | Pases | Acompañante | Menu | Alergias | Mesa Opcional', {
            x: 7.62, y: 2.02, w: 4.85, h: 0.55, fontSize: 9.8, bold: true, color: C.BLUE, fill: { color: 'F0F9FF' }, fontFace: 'Consolas'
        });
        s.addText([
            '• Soporta archivos nativos Excel (.xlsx, .xls), .csv y pegado directo desde Google Sheets.',
            '• Modo Agregar omite teléfonos repetidos automáticamente; Modo Reemplazar renueva el padrón completo.',
            '• Plantillas verificadas en Meta Cloud API: Invitaciones (3 estilos), Recordatorios RSVP, Avisos Logísticos y Pases QR.',
            '• Programador inteligente con Radar Anti-Colisión para envíos masivos seguros.',
            '• Sincronización en 1 clic con las confirmaciones recibidas desde la invitación web.'
        ].join('\n\n'), { x: 7.62, y: 2.72, w: 4.85, h: 3.8, fontSize: 10.8, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial' });
        addFooter(s, 5);
    }

    // --- SLIDE 6: DISTRIBUCIÓN DE MESAS 2D & CAPITÁN ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '5. Arquitectura de Salón', 'Croquis Interactivo de Mesas 2D & Ficha de Cocina');
        const img = shot('demo-shot-2-seating.png');
        if (img) s.addImage({ path: img, x: 0.6, y: 1.4, w: 6.7, h: 5.3 });
        s.addShape(pptx.ShapeType.roundRect, { x: 7.55, y: 1.4, w: 5.18, h: 5.3, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
        s.addText('Diseño espacial y precisión gastronómica', { x: 7.85, y: 1.65, w: 4.6, h: 0.4, fontSize: 15.5, bold: true, color: C.NAVY, fontFace: 'Georgia' });
        s.addText([
            '• Arrastra y acomoda mesas redondas, rectangulares, imperiales, pista de baile, escenario DJ y mesa de honor.',
            '• Asigna familias confirmadas mediante Drag & Drop con validación automática de cupo máximo por mesa.',
            '• Indicadores visuales automáticos en mesas que cuentan con comensales celíacos, vegetarianos o con alergias severas.',
            '• Impresión directa de Hoja de Servicio para Capitán de Meseros y Chef Ejecutivo sin marcas de agua.'
        ].join('\n\n'), { x: 7.85, y: 2.25, w: 4.6, h: 4.1, fontSize: 11.2, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial' });
        addFooter(s, 6);
    }

    // --- SLIDE 7: FINANZAS, CONTRATOS, PROVEEDORES Y BARRA ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '6. Administración & Presupuesto', 'Proveedores, Contratos, SPEI y Calculadora de Barra');
        const items = [
            ['🏢 Proveedores & Anticipos', 'Control confidencial de montos pactados, anticipos pagados, fechas de vencimiento y saldos por liquidar de cada proveedor del evento.'],
            ['📑 Expediente & Contratos', 'Resguardo estructurado de contratos firmados, alcances de servicio, requerimientos eléctricos de montaje y anexos legales.'],
            ['💳 Comprobantes & SPEI', 'Validación transparente de regalos monetarios y pagos de bodas destino con visor de comprobantes bancarios para los novios.'],
            ['🍾 Calculadora de Barra & Vinos', 'Cálculo exacto de botellas de tequila, whisky, ron, vodka, vino y champaña según aforo y clima, más bitácora de descorche.']
        ];
        items.forEach((it, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 0.6 + col * 6.2;
            const y = 1.45 + row * 2.7;
            s.addShape(pptx.ShapeType.roundRect, { x, y, w: 5.93, h: 2.45, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
            s.addShape(pptx.ShapeType.rect, { x, y, w: 0.1, h: 2.45, fill: { color: idx % 2 === 0 ? C.GOLD : C.EMERALD } });
            s.addText(it[0], { x: x + 0.3, y: y + 0.25, w: 5.4, h: 0.45, fontSize: 15.5, bold: true, color: C.NAVY, fontFace: 'Georgia' });
            s.addText(it[1], { x: x + 0.3, y: y + 0.8, w: 5.4, h: 1.4, fontSize: 11.5, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial', lineSpacingMultiple: 1.25 });
        });
        addFooter(s, 7);
    }

    // --- SLIDE 8: DESIGN STUDIO, ÁLBUM QR Y PLAYLIST DJ ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '7. Experiencia & Estilo', 'Design Studio, Álbum Colaborativo QR y Playlist DJ');
        const cols = [
            ['🎨 Design Studio Nupcial', 'Construye el concepto estético del evento: paleta de color oficial, tipografías, atmósfera floral, código de vestimenta y exporta el Dossier de Estilo en PDF.'],
            ['📸 Álbum Colaborativo (QR)', 'Descarga e imprime las tarjetas de alta costura con código QR para las mesas. Los invitados escanean desde su cámara y suben fotos en vivo a la galería.'],
            ['🎵 Playlist para el DJ', 'Define las canciones irremplazables (Entrada, Primer Vals, Brindis), recibe sugerencias de invitados y bloquea géneros en la Lista Negra (Do Not Play).'],
            ['✈️ Logística & Shuttles', 'Centraliza hoteles sede, códigos de tarifa grupal, horarios de camionetas van y recomendaciones para invitados foráneos en bodas destino.']
        ];
        cols.forEach((it, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 0.6 + col * 6.2;
            const y = 1.45 + row * 2.7;
            s.addShape(pptx.ShapeType.roundRect, { x, y, w: 5.93, h: 2.45, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
            s.addShape(pptx.ShapeType.rect, { x, y, w: 0.1, h: 2.45, fill: { color: C.BLUE } });
            s.addText(it[0], { x: x + 0.3, y: y + 0.25, w: 5.4, h: 0.45, fontSize: 15.5, bold: true, color: C.NAVY, fontFace: 'Georgia' });
            s.addText(it[1], { x: x + 0.3, y: y + 0.8, w: 5.4, h: 1.4, fontSize: 11.5, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial', lineSpacingMultiple: 1.25 });
        });
        addFooter(s, 8);
    }

    // --- SLIDE 9: OPERACIÓN DÍA D & HOSTESS QR ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '8. Ejecución en Vivo', 'Modo Día D (Run of Show) & Recepción Hostess QR');
        const imgHostess = shot('demo-shot-6-hostess.png');
        const imgDayOf = shot('demo-shot-7-dayof.png');
        if (imgHostess) s.addImage({ path: imgHostess, x: 0.6, y: 1.45, w: 5.9, h: 4.1 });
        if (imgDayOf) s.addImage({ path: imgDayOf, x: 6.83, y: 1.45, w: 5.9, h: 4.1 });
        s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: 5.72, w: 12.13, h: 1.15, fill: { color: C.NAVY }, rectRadius: 0.1 });
        s.addText('⚡ Puerta sin filas + Precisión militar: La hostess escanea el QR del invitado para verificar sus pases y mesa asignada al instante, mientras la coordinadora controla cada hito del evento y botones SOS de llamada/WhatsApp a proveedores.', {
            x: 0.85, y: 5.85, w: 11.6, h: 0.88, fontSize: 11.2, color: C.WHITE, valign: 'middle', fontFace: 'Arial'
        });
        addFooter(s, 9);
    }

    // --- SLIDE 10: PORTAL DE NOVIOS ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '9. Experiencia del Cliente', 'Cómo Entregar el Portal Interactivo a tus Parejas');
        const imgNovios = shot('demo-shot-4-novios.png');
        if (imgNovios) s.addImage({ path: imgNovios, x: 0.6, y: 1.4, w: 6.7, h: 5.3 });
        s.addShape(pptx.ShapeType.roundRect, { x: 7.55, y: 1.4, w: 5.18, h: 5.3, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
        s.addText('Configuración en 60 segundos', { x: 7.85, y: 1.65, w: 4.6, h: 0.4, fontSize: 16, bold: true, color: C.NAVY, fontFace: 'Georgia' });
        s.addText([
            '1. Entra a "⚙️ Configuración & Planes" con la boda seleccionada.',
            '2. En la tarjeta "Credenciales de Acceso Directo Novios", personaliza su usuario (ej. sofia-y-alejandro) y su contraseña.',
            '3. Activa o apaga con interruptores individuales qué módulos deseas habilitarles.',
            '4. Comparte el acceso con un clic por WhatsApp: tus novios podrán entrar desde cualquier celular o computadora en paseboda.com.'
        ].join('\n\n'), { x: 7.85, y: 2.22, w: 4.6, h: 4.1, fontSize: 11.2, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial' });
        addFooter(s, 10);
    }

    // --- SLIDE 11: PLANES OFICIALES Y SOPORTE VIP ---
    {
        const s = pptx.addSlide();
        addHeaderBar(s, '10. Planes & Soporte Oficial', 'Suscripciones Oficiales PaseBoda & Atención Directa');
        const plans = [
            {
                badge: '1 A 10 BODAS SIMULTÁNEAS',
                name: '🥈 Plan Signature Pro',
                price: '$1,990 MXN / mes',
                sub: 'o $19,900 MXN / año (2 meses gratis)',
                desc: 'Invitaciones Web, Envíos WhatsApp Meta Cloud API, Mesas 2D, Kanban, Contratos, Hostess QR, Álbum y Playlist.',
                accent: C.BLUE
            },
            {
                badge: 'HASTA 15 BODAS · MARCA BLANCA',
                name: '👑 Plan Atelier Elite',
                price: '$3,290 MXN / mes',
                sub: 'o $32,900 MXN / año (2 meses gratis)',
                desc: 'Todo Signature Pro + Marca Blanca Total de tu Agencia, Calculadora de Barra, Design Studio, PDFs ilimitados y Soporte VIP.',
                accent: C.GOLD
            },
            {
                badge: '1 EVENTO · VIGENCIA 12 MESES',
                name: '💍 Pase Boda Única',
                price: '$4,820 MXN',
                sub: 'Pago único anual · Sin mensualidades',
                desc: 'Diseñado para parejas o coordinación de un único evento con suite completa durante 12 meses continuos.',
                accent: C.EMERALD
            }
        ];
        plans.forEach((p, idx) => {
            const x = 0.6 + idx * 4.12;
            s.addShape(pptx.ShapeType.roundRect, { x, y: 1.42, w: 3.88, h: 4.15, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.12 });
            s.addShape(pptx.ShapeType.rect, { x, y: 1.42, w: 3.88, h: 0.12, fill: { color: p.accent } });
            s.addText(p.badge, { x: x + 0.2, y: 1.68, w: 3.48, h: 0.25, fontSize: 8.5, bold: true, color: p.accent, fontFace: 'Arial' });
            s.addText(p.name, { x: x + 0.2, y: 1.98, w: 3.48, h: 0.42, fontSize: 16, bold: true, color: C.NAVY, fontFace: 'Georgia' });
            s.addText(p.price, { x: x + 0.2, y: 2.48, w: 3.48, h: 0.42, fontSize: 18, bold: true, color: C.TEXT_DARK, fontFace: 'Arial' });
            s.addText(p.sub, { x: x + 0.2, y: 2.88, w: 3.48, h: 0.28, fontSize: 9.5, bold: true, color: C.EMERALD, fontFace: 'Arial' });
            s.addText(p.desc, { x: x + 0.2, y: 3.3, w: 3.48, h: 2.0, fontSize: 10.8, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial', lineSpacingMultiple: 1.25 });
        });

        s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: 5.8, w: 12.13, h: 1.1, fill: { color: C.NAVY }, rectRadius: 0.12 });
        s.addText('💬 Soporte Técnico & Concierge PaseBoda   |   Web: https://paseboda.com   |   WhatsApp Directo: +52 81 2219 9352   |   Correo: bienvenida@paseboda.com', {
            x: 0.85, y: 5.95, w: 11.6, h: 0.8, fontSize: 12, bold: true, color: C.GOLD_LIGHT, align: 'center', valign: 'middle', fontFace: 'Arial'
        });
        addFooter(s, 11);
    }

    const pptxPath = path.join(OUT_DIR, 'Guia_Completa_PaseBoda.pptx');
    await pptx.writeFile({ fileName: pptxPath });
    const sizeKb = Math.round(fs.statSync(pptxPath).size / 1024);
    console.log(`✓ Generado: ${pptxPath} (${sizeKb} KB)`);
}

(async () => {
    buildTemplates();
    await buildPresentation();
})();
