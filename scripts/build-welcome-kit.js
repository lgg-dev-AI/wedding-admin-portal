// ==========================================================================
// GENERADOR OFICIAL DEL MANUAL OPERATIVO Y KIT DE BIENVENIDA PASEBODA v3.0
// Manual exhaustivo de entrenamiento para el usuario final (29 diapositivas)
// Cubre todos los módulos, botones, modales, sub-procesos y reportes PDF
// ==========================================================================

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const PptxGenJS = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'kit-bienvenida');
const SHOTS_DIR = process.env.MANUAL_SHOTS_DIR || 'C:/Users/Luis/.gemini/antigravity/brain/9cbaf1ea-6608-4175-9a0d-be1197676424/scratch/manual_shots';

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

    const wb = XLSX.utils.book_new();
    const wsInvitados = XLSX.utils.aoa_to_sheet([HEADERS, ...SAMPLE_ROWS]);
    wsInvitados['!cols'] = [
        { wch: 28 }, { wch: 18 }, { wch: 10 }, { wch: 26 }, { wch: 18 }, { wch: 18 }, { wch: 16 }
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
// 2. MANUAL DE ENTRENAMIENTO OPERATIVO (29 DIAPOSITIVAS WIDESCREEN 16:9)
// =========================================================================
async function buildPresentation() {
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 inches
    pptx.author = 'PaseBoda · Manual Oficial de Usuario';
    pptx.company = 'PaseBoda';
    pptx.subject = 'Manual Operativo Paso a Paso: Módulos, Botones, Modales y Procesos';
    pptx.title = 'Guía Completa de Uso PaseBoda — Manual Operativo Detallado';

    const C = {
        NAVY: '0F172A',
        NAVY_CARD: '1E293B',
        GOLD: 'C5A059',
        GOLD_LIGHT: 'FDE68A',
        EMERALD: '059669',
        EMERALD_BG: 'ECFDF5',
        BLUE: '0284C7',
        BLUE_BG: 'F0F9FF',
        LIGHT_BG: 'F8FAFC',
        WHITE: 'FFFFFF',
        TEXT_DARK: '0F172A',
        TEXT_MUTED: '334155',
        TEXT_SUB: '64748B',
        BORDER: 'CBD5E1'
    };

    const totalSlides = 29;

    const getImg = (file) => {
        const p1 = path.join(SHOTS_DIR, file);
        if (fs.existsSync(p1)) return p1;
        const p2 = path.join(ROOT, file);
        if (fs.existsSync(p2)) return p2;
        return null;
    };

    const addHeader = (slide, sectionTag, title, pageNum) => {
        slide.background = { color: C.LIGHT_BG };
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.96, fill: { color: C.NAVY } });
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0.96, w: 13.33, h: 0.04, fill: { color: C.GOLD } });
        slide.addText(sectionTag.toUpperCase(), {
            x: 0.45, y: 0.12, w: 10, h: 0.22,
            fontSize: 8.8, bold: true, color: C.GOLD, charSpacing: 1.8, fontFace: 'Arial'
        });
        slide.addText(title, {
            x: 0.45, y: 0.36, w: 10.8, h: 0.46,
            fontSize: 18.5, bold: true, color: C.WHITE, fontFace: 'Georgia'
        });
        slide.addText(`${pageNum} / ${totalSlides}`, {
            x: 11.5, y: 0.32, w: 1.4, h: 0.3,
            fontSize: 9.5, bold: true, color: C.GOLD_LIGHT, align: 'right', fontFace: 'Arial'
        });
        slide.addText('Manual Operativo de Usuario · https://paseboda.com   |   Cada botón, modal y proceso explicado paso a paso', {
            x: 0.45, y: 7.16, w: 12.43, h: 0.22,
            fontSize: 8, color: C.TEXT_SUB, align: 'right', fontFace: 'Arial'
        });
    };

    // Layout A: 1 captura grande a la izquierda + desglose detallado de botones/modales a la derecha
    const addSingleShotSlide = ({ pageNum, tag, title, imgFile, imgCaption, boxTitle, items, tip }) => {
        const s = pptx.addSlide();
        addHeader(s, tag, title, pageNum);

        const imgPath = getImg(imgFile);
        s.addShape(pptx.ShapeType.roundRect, {
            x: 0.42, y: 1.18, w: 7.15, h: 4.52,
            fill: { color: C.NAVY }, line: { color: C.BORDER, width: 1.2 }, rectRadius: 0.08
        });
        if (imgPath) {
            s.addImage({ path: imgPath, x: 0.48, y: 1.24, w: 7.03, h: 4.12 });
        }
        s.addText(imgCaption || '', {
            x: 0.52, y: 5.4, w: 6.95, h: 0.25,
            fontSize: 8.5, bold: true, color: C.GOLD_LIGHT, align: 'center', fontFace: 'Arial'
        });

        if (tip) {
            s.addShape(pptx.ShapeType.roundRect, {
                x: 0.42, y: 5.82, w: 7.15, h: 1.22,
                fill: { color: C.BLUE_BG }, line: { color: '93C5FD', width: 1 }, rectRadius: 0.08
            });
            s.addText(`💡 REGLA OPERATIVA Y TIP PRÁCTICO:\n${tip}`, {
                x: 0.58, y: 5.9, w: 6.85, h: 1.05,
                fontSize: 9.2, color: C.TEXT_DARK, valign: 'middle', fontFace: 'Arial', lineSpacingMultiple: 1.18
            });
        }

        // Panel derecho: Guía de botones, campos y modales
        s.addShape(pptx.ShapeType.roundRect, {
            x: 7.75, y: 1.18, w: 5.16, h: 5.86,
            fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.1
        });
        s.addShape(pptx.ShapeType.rect, { x: 7.75, y: 1.18, w: 5.16, h: 0.09, fill: { color: C.EMERALD } });
        s.addText(boxTitle, {
            x: 7.95, y: 1.35, w: 4.76, h: 0.36,
            fontSize: 13.5, bold: true, color: C.NAVY, fontFace: 'Georgia'
        });

        const formattedRuns = [];
        items.forEach((it, idx) => {
            formattedRuns.push({ text: `${it.head}: `, options: { bold: true, color: C.NAVY, fontSize: 9.6, fontFace: 'Arial' } });
            formattedRuns.push({ text: `${it.body}${idx < items.length - 1 ? '\n\n' : ''}`, options: { bold: false, color: C.TEXT_MUTED, fontSize: 9.4, fontFace: 'Arial' } });
        });

        s.addText(formattedRuns, {
            x: 7.95, y: 1.78, w: 4.78, h: 5.12,
            valign: 'top', lineSpacingMultiple: 1.15
        });
    };

    // Layout B: 2 capturas arriba (Módulo + Modal abierto) y matriz operativa abajo
    const addDualShotSlide = ({ pageNum, tag, title, leftImg, leftCap, rightImg, rightCap, cards }) => {
        const s = pptx.addSlide();
        addHeader(s, tag, title, pageNum);

        const drawShotBox = (x, file, cap) => {
            s.addShape(pptx.ShapeType.roundRect, {
                x, y: 1.16, w: 6.12, h: 3.56,
                fill: { color: C.NAVY }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.08
            });
            const p = getImg(file);
            if (p) s.addImage({ path: p, x: x + 0.06, y: 1.22, w: 6.0, h: 3.2 });
            s.addText(cap, {
                x: x + 0.1, y: 4.44, w: 5.92, h: 0.24,
                fontSize: 8.5, bold: true, color: C.GOLD_LIGHT, align: 'center', fontFace: 'Arial'
            });
        };

        drawShotBox(0.42, leftImg, leftCap);
        drawShotBox(6.79, rightImg, rightCap);

        const colW = (12.49 - (cards.length - 1) * 0.2) / cards.length;
        cards.forEach((c, idx) => {
            const x = 0.42 + idx * (colW + 0.2);
            s.addShape(pptx.ShapeType.roundRect, {
                x, y: 4.86, w: colW, h: 2.18,
                fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.08
            });
            s.addShape(pptx.ShapeType.rect, {
                x, y: 4.86, w: 0.08, h: 2.18,
                fill: { color: idx % 2 === 0 ? C.BLUE : C.GOLD }
            });
            s.addText(c.head, {
                x: x + 0.18, y: 4.96, w: colW - 0.28, h: 0.32,
                fontSize: 10.8, bold: true, color: C.NAVY, fontFace: 'Georgia'
            });
            s.addText(c.body, {
                x: x + 0.18, y: 5.3, w: colW - 0.28, h: 1.66,
                fontSize: 9.1, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial', lineSpacingMultiple: 1.16
            });
        });
    };

    // =====================================================================
    // SLIDE 1: PORTADA DEL MANUAL OPERATIVO DE USUARIO
    // =====================================================================
    {
        const s = pptx.addSlide();
        s.background = { color: C.NAVY };
        s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.1, fill: { color: C.GOLD } });
        s.addText('MANUAL OFICIAL DE OPERACIÓN Y ENTRENAMIENTO PASO A PASO', {
            x: 0.7, y: 0.9, w: 7.5, h: 0.3,
            fontSize: 10.5, bold: true, color: C.GOLD, charSpacing: 2.2, fontFace: 'Arial'
        });
        s.addText('Guía Completa de Uso\nPaseBoda Suite 3.0', {
            x: 0.7, y: 1.35, w: 6.2, h: 1.65,
            fontSize: 33, bold: true, color: C.WHITE, fontFace: 'Georgia', lineSpacingMultiple: 1.12
        });
        s.addText('Documento práctico diseñado para quien opera la plataforma todos los días. Incluye el funcionamiento exacto de los 15 módulos, más de 30 ventanas modales emergentes, procesos externos (Briefing Web, Álbum QR, Portal Destino), Asistente Copilot y los 9 reportes PDF.', {
            x: 0.7, y: 3.15, w: 6.0, h: 1.35,
            fontSize: 11.8, color: 'CBD5E1', fontFace: 'Arial', lineSpacingMultiple: 1.28
        });

        const badges = [
            '✓ 15 Módulos Operativos Detallados',
            '✓ 30+ Botones y Modales Explicados',
            '✓ Procesos Web, WhatsApp API y QR en Vivo',
            '✓ 9 Reportes Imprimibles PDF sin Marca de Agua'
        ];
        badges.forEach((b, i) => {
            s.addText(b, {
                x: 0.7, y: 4.68 + i * 0.36, w: 5.8, h: 0.3,
                fontSize: 11, bold: true, color: C.GOLD_LIGHT, fontFace: 'Arial'
            });
        });

        s.addShape(pptx.ShapeType.roundRect, { x: 0.7, y: 6.25, w: 4.5, h: 0.58, fill: { color: C.EMERALD }, rectRadius: 0.08 });
        s.addText('Acceso a tu Cuenta: https://paseboda.com', {
            x: 0.8, y: 6.35, w: 4.3, h: 0.38,
            fontSize: 12, bold: true, color: C.WHITE, align: 'center', fontFace: 'Arial'
        });

        const heroShot = getImg('02_navbar_dashboard.jpg');
        if (heroShot) {
            s.addShape(pptx.ShapeType.roundRect, { x: 7.05, y: 1.2, w: 5.75, h: 4.85, fill: { color: C.NAVY_CARD }, line: { color: C.GOLD, width: 1.5 }, rectRadius: 0.12 });
            s.addImage({ path: heroShot, x: 7.18, y: 1.35, w: 5.49, h: 4.55 });
        }
    }

    // =====================================================================
    // SLIDE 2: MAPA GENERAL DE NAVEGACIÓN (ÍNDICE OPERATIVO)
    // =====================================================================
    {
        const s = pptx.addSlide();
        addHeader(s, 'Índice General de Entrenamiento', 'Mapa Completo de Módulos, Modales y Procesos Externos', 2);

        const groups = [
            {
                title: 'A. Acceso, Barra Global y Briefing (Págs. 3-6)',
                body: '• Pantalla de Login (Planner vs Pareja) y Recuperar Clave.\n• Candado de seguridad por inactividad (25 min).\n• Barra Superior: Selector de boda, "+ Nueva Boda" (modalNewWedding) y "✏️ Datos & Accesos Novios" (modalEditWeddingGeneral).\n• Proceso externo "📝 Formulario de Briefing" (onboarding.html) con auditoría de 8 bloques.'
            },
            {
                title: 'B. Control, Kanban y Convocatoria WhatsApp (Págs. 7-14)',
                body: '• Torre de Control, Alertas Rápidas, Estimador de Presupuesto y Dossiers PDF / Ficha de Cocina (modalChefReport).\n• CRM Actividades Kanban + Modal "+ Nueva Actividad" + Checklist de 12 meses.\n• Convocatoria: "+ Registrar Familia", "📥 Importar Excel/CSV", Sincronizar RSVPs Web, Etapas Meta API, "⚡ Enviar en Lote / Radar" y "👁️ Showroom Novios".'
            },
            {
                title: 'C. Salón 2D, Finanzas, Contratos y Barra (Págs. 15-20)',
                body: '• Plano de Mesas 2D Drag & Drop + Modales de mesas/decoración + "🖨️ Hoja de Capitán de Meseros".\n• Proveedores & Anticipos: "+ Nuevo Proveedor", "➕ Abonar / Liquidar" y "💬 Recordatorio WhatsApp".\n• Expediente de Contratos con Visor Zoom/Rotar 90°.\n• Comprobantes SPEI + Suite Bodas Destino (?portal=ID).\n• Calculadora de Barra Libre y Conciliación de Botellas.'
            },
            {
                title: 'D. Experiencia, Día D, Hostess y Novios (Págs. 21-29)',
                body: '• Design Studio (Paleta HEX + Moodboard + PDF).\n• Álbum Colaborativo en Vivo + Modal "🖨️ Tarjeta QR" + subida móvil en album.html y descarga .ZIP.\n• Playlist DJ y Lista Negra (Do Not Play).\n• Cronograma Minuto a Minuto, botón global "⚡ Modo Día D" (SOS), Escáner QR Hostess en puerta, Vuelos/Hoteles, Configuración Portal Novios y Asistente Copilot.'
            }
        ];

        groups.forEach((g, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 0.45 + col * 6.32;
            const y = 1.25 + row * 2.85;
            s.addShape(pptx.ShapeType.roundRect, { x, y, w: 6.1, h: 2.65, fill: { color: C.WHITE }, line: { color: C.BORDER, width: 1 }, rectRadius: 0.1 });
            s.addShape(pptx.ShapeType.rect, { x, y, w: 6.1, h: 0.1, fill: { color: idx % 2 === 0 ? C.GOLD : C.BLUE } });
            s.addText(g.title, { x: x + 0.22, y: y + 0.2, w: 5.66, h: 0.35, fontSize: 13, bold: true, color: C.NAVY, fontFace: 'Georgia' });
            s.addText(g.body, { x: x + 0.22, y: y + 0.62, w: 5.66, h: 1.9, fontSize: 9.8, color: C.TEXT_MUTED, valign: 'top', fontFace: 'Arial', lineSpacingMultiple: 1.22 });
        });
    }

    // =====================================================================
    // SLIDE 3: PANTALLA DE ACCESO, ROLES Y BLOQUEO DE SEGURIDAD
    // =====================================================================
    addSingleShotSlide({
        pageNum: 3,
        tag: 'Sección 1 · Acceso y Seguridad',
        title: 'Inicio de Sesión, Recuperación de Clave y Auto-Bloqueo',
        imgFile: '01_login.jpg',
        imgCaption: 'Pantalla inicial en https://paseboda.com (Acceso unificado para Planners y Parejas)',
        boxTitle: 'Controles de la Pantalla de Acceso',
        items: [
            { head: '1. Ingreso Wedding Planner', body: 'Escribe tu correo electrónico registrado (sin importar mayúsculas/minúsculas) y tu contraseña. El servidor sincroniza automáticamente tus bodas en cualquier computadora o tablet.' },
            { head: '2. Ingreso Directo de Novios', body: 'En esta misma pantalla la pareja ingresa el "Usuario de Pareja" (ej. sofia-y-alejandro) y la contraseña que tú les configuraste, entrando directo a su Portal de Novios.' },
            { head: '3. Botón "¿Olvidaste tu contraseña?"', body: 'Abre la vista de recuperación: ingresas tu correo y el sistema genera una clave segura nueva enviándola directamente a tu bandeja de entrada.' },
            { head: '4. Botón "Probar Demo Interactiva"', body: 'Permite mostrar la herramienta en juntas comerciales con datos de muestra sin exponer la información real de tus clientes.' },
            { head: '5. Bloqueo por Inactividad (25 min)', body: 'Si dejas tu laptop abierta sin usar durante 25 minutos, se activa una cortina de seguridad que oculta montos y teléfonos hasta que reingreses tu clave.' }
        ],
        tip: 'Tus datos ya no dependen de un solo navegador: puedes iniciar sesión en tu oficina en Mac/PC y abrir la misma cuenta desde tu celular o iPad camino al salón.'
    });

    // =====================================================================
    // SLIDE 4: BARRA SUPERIOR GLOBAL Y NAVEGACIÓN LATERAL
    // =====================================================================
    addSingleShotSlide({
        pageNum: 4,
        tag: 'Sección 1 · Navegación Global',
        title: 'Barra Superior (Navbar) y Tarjeta Lateral del Evento',
        imgFile: '02_navbar_dashboard.jpg',
        imgCaption: 'Barra superior fija presente en todo momento + Menú lateral agrupado en 6 bloques',
        boxTitle: 'Qué hace cada botón de la Barra Superior',
        items: [
            { head: 'Selector de Boda (Dropdown)', body: 'Cambia en 1 clic entre todas tus bodas activas. Toda la pantalla (invitados, mesas, pagos y contratos) cambia de inmediato al evento elegido.' },
            { head: 'Botón "+ Nueva Boda"', body: 'Abre el modal de alta para crear un proyecto desde cero (hasta 10 bodas en Signature Pro o 15 en Atelier Elite).' },
            { head: 'Botón "📝 Formulario de Briefing"', body: 'Abre en una pestaña nueva el cuestionario oficial (onboarding.html) para levantar toda la información de la invitación web con los novios.' },
            { head: 'Switcher "👑 Wedding Planner ⇄ 👰 Vista Novios"', body: 'Te permite alternar en vivo entre tu consola completa de agencia y la vista exacta que ven tus novios para verificar qué módulos tienen encendidos.' },
            { head: 'Botón pulsante "⚡ Modo Día D"', body: 'Despliega la consola de emergencia en pantalla completa para el día del evento (reloj en vivo, buscador de mesas y botones SOS a proveedores).' },
            { head: 'Botones "🌐 Ver Web" y "✏️ Datos & Accesos"', body: '"Ver Web" abre la invitación digital publicada; "✏️ Datos & Accesos Novios" (en la tarjeta del menú izquierdo) edita presupuesto, CLABE y claves de la pareja.' }
        ],
        tip: 'En pantallas móviles o tablets verticales, el menú izquierdo se convierte automáticamente en un cajón deslizable al tocar el botón "☰ Menú".'
    });

    // =====================================================================
    // SLIDE 5: MODALES DE CREACIÓN Y EDICIÓN GENERAL DE BODA
    // =====================================================================
    addDualShotSlide({
        pageNum: 5,
        tag: 'Sección 1 · Configuración Base del Proyecto',
        title: 'Modales "+ Nueva Boda" y "✏️ Editar Datos & Accesos Novios"',
        leftImg: '03_modal_new_wedding.jpg',
        leftCap: 'Modal "+ Nueva Boda" (modalNewWedding)',
        rightImg: '04_modal_edit_wedding.jpg',
        rightCap: 'Modal "✏️ Datos & Accesos Novios" (modalEditWeddingGeneral)',
        cards: [
            {
                head: '1. Alta en "+ Nueva Boda"',
                body: 'Capturas: Nombres de la pareja, Fecha del evento, Recinto/Ciudad, Meta estimada de invitados, Estilo visual y si es Boda Local o Boda Destino. Al guardar, el sistema crea su espacio aislado y te ofrece abrir de inmediato su Briefing Web.'
            },
            {
                head: '2. Finanzas y CLABE en "✏️ Editar"',
                body: 'Dentro de "✏️ Datos & Accesos Novios" defines el Presupuesto Total, Meta de Luna de Miel, Costo de Platillo por persona, y los datos bancarios (Banco, Beneficiario y CLABE de 18 dígitos) para la Mesa de Regalos SPEI.'
            },
            {
                head: '3. URL de Invitación y Cierre',
                body: 'Aquí vinculas o actualizas el enlace externo de su Invitación Web (para que los botones de WhatsApp apunten a ella), configuras usuario/contraseña de la pareja o eliminas proyectos de prueba.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 6: PROCESO EXTERNO — FORMULARIO DE BRIEFING (ONBOARDING.HTML)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 6,
        tag: 'Sección 1 · Proceso Externo Conectado',
        title: 'Formulario de Briefing para Invitación Web (onboarding.html)',
        imgFile: '05_onboarding_briefing.jpg',
        imgCaption: 'Proceso independiente que se abre al pulsar "📝 Formulario de Briefing" (puedes compartir el link a los novios)',
        boxTitle: 'Las 8 Secciones y su Auditoría Automática',
        items: [
            { head: '¿Para qué sirve este proceso?', body: 'Recopila de forma ordenada toda la información literaria, logística y visual necesaria para maquetar la invitación web interactiva sin perder audios o textos sueltos en WhatsApp.' },
            { head: 'Bloques 1 al 4 (Identidad y Sedes)', body: 'Nombres como aparecerán en portada, padres/padrinos, fecha/hora exacta, dirección e hipervínculos de Google Maps/Waze para Ceremonia y Recepción, más link a carpeta de fotos en Google Drive.' },
            { head: 'Bloques 5 al 6 (Protocolo y Regalos)', body: 'Itinerario visual de actividades para los invitados, código de vestimenta (Formal, Riguroso, Cocktail), colores reservados para la novia, tiendas departamentales y cuenta CLABE.' },
            { head: 'Bloques 7 al 8 (RSVP y Foráneos)', body: 'Configuración de confirmación interactiva por WhatsApp, fecha límite de RSVP, hoteles sede con código de convenio y rutas de transporte.' },
            { head: 'Botón Final "Enviar y Auditar"', body: 'Ejecuta un auditor inteligente de los 8 bloques, marca el briefing como completado en tu portal y envía el Dossier HTML completo por correo y respaldo administrativo.' }
        ],
        tip: 'Importante: En la Vista de Novios, el sistema solicita tener completado este Briefing antes de liberar módulos operativos avanzados para asegurar orden desde el día 1.'
    });

    // =====================================================================
    // SLIDE 7: MÓDULO 1A — TORRE DE CONTROL (DASHBOARD SUPERIOR)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 7,
        tag: 'Módulo 1 · Torre de Control (tab-dashboard)',
        title: 'Lectura de Métricas en Vivo, Alertas Rápidas y Nota a Novios',
        imgFile: '02_navbar_dashboard.jpg',
        imgCaption: 'Vista superior de Torre de Control al seleccionar cualquier boda activa',
        boxTitle: 'Elementos Accionables de la Torre de Control',
        items: [
            { head: 'Banda de Cuenta Regresiva', body: 'Calcula automáticamente cuántos días faltan para la boda, la fecha sugerida de Límite RSVP de invitados, el Corte Definitivo de Banquete y el porcentaje de aforo confirmado.' },
            { head: '3 Tarjetas de Acción Rápida (Clicables)', body: '• Roja ("Invitados sin Enviar"): te lleva directo a Convocatoria filtrado en pendientes.\n• Ámbar ("Confirmados sin Mesa"): abre el Plano 2D para sentarlos.\n• Azul ("Comprobantes SPEI"): abre Finanzas para validar depósitos.' },
            { head: 'KPIs Ejecutivos', body: 'Resumen instantáneo de pases confirmados vs meta, mesas ocupadas, presupuesto ejercido en proveedores y monto acumulado en regalos.' },
            { head: 'Comunicado / Nota de la Planner', body: 'Recuadro editable donde escribes avisos semanales para la pareja (ej. "Esta semana cerramos floristería y prueba de menú"); aparece destacado al instante en su Portal de Novios.' }
        ],
        tip: 'Acostúmbrate a revisar las 3 Tarjetas de Acción Rápida cada mañana: si las tres están en "0", la boda no tiene ningún cuello de botella pendiente.'
    });

    // =====================================================================
    // SLIDE 8: MÓDULO 1B — ESTIMADOR DE PRESUPUESTO Y DOSSIERS PDF / COCINA
    // =====================================================================
    addDualShotSlide({
        pageNum: 8,
        tag: 'Módulo 1 · Presupuesto Inteligente y Reportes Ejecutivos',
        title: 'Estimador de Presupuesto (Dona) y Modal Ficha Técnica de Cocina',
        leftImg: '06_dashboard_budget.jpg',
        leftCap: 'Sección inferior: Estimador Inteligente de Presupuesto y Platillos',
        rightImg: '07_modal_chef_pdf.jpg',
        rightCap: 'Modal "👨‍🍳 Ficha Técnica de Cocina & Alergias" (modalChefReport)',
        cards: [
            {
                head: 'Estimador Inteligente (7 Rubros)',
                body: 'Distribuye automáticamente el presupuesto total bajo la regla de oro nupcial (45% Banquete, 12% Foto/Video, 10% Música, 10% Flores, 8% Moda, 5% Barra, 10% Imprevistos), compáralo contra lo contratado e imprime el PDF con "🖨️ Desglose".'
            },
            {
                head: 'Botón "📄 Reporte Ejecutivo PDF"',
                body: 'Abre el modal modalPDFPreview con un documento integral listo para junta con los novios (asistencia, finanzas, mesas y proveedores), incluyendo botones de Acciones Mágicas.'
            },
            {
                head: 'Botón "👨‍🍳 Ficha Técnica Cocina"',
                body: 'Abre modalChefReport: resume el conteo exacto de cada platillo (Filete, Salmón, Risotto, Vegano, Infantil) y genera una tabla crítica con nombre, mesa y alergia exacta para entregar al Chef.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 9: MÓDULO 2 — CRM DE ACTIVIDADES (KANBAN)
    // =====================================================================
    addDualShotSlide({
        pageNum: 9,
        tag: 'Módulo 2 · Gestión de Tareas (tab-kanban)',
        title: 'Tablero Kanban de Actividades y Modal "+ Nueva Actividad"',
        leftImg: '08_kanban.jpg',
        leftCap: 'Tablero Kanban con filtros por responsable y avance porcentual',
        rightImg: '09_modal_kanban_task.jpg',
        rightCap: 'Modal "+ Nueva Actividad" (openNewTaskModal)',
        cards: [
            {
                head: 'Columnas y Botones Rápidos',
                body: 'Organiza pendientes en Por Hacer, En Curso y Completado. Puedes arrastrar tarjetas (Drag & Drop) o usar los botones rápidos de cada tarjeta: "▶ En Curso", "✓ Completar", "↺ Reabrir" y "🗑️ Eliminar".'
            },
            {
                head: 'Filtro Planner vs Solo Novios',
                body: 'Al crear una actividad eliges si el responsable es "📋 Wedding Planner" o "💍 Novios" (ej. entregar lista de canciones o acta civil). Usa las píldoras superiores para filtrar y supervisar qué le falta a la pareja.'
            },
            {
                head: 'Restaurar Checklist e Imprimir',
                body: 'El botón "↺ Restaurar Checklist" precarga el calendario maestro sugerido de 12 meses; el botón "🖨️ Imprimir Reporte" genera la minuta de tareas en PDF para tus reuniones de avance.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 10: MÓDULO 3A — CONVOCATORIA Y ENVÍOS WHATSAPP (PANORAMA)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 10,
        tag: 'Módulo 3 · Convocatoria & WhatsApp (tab-dispatch)',
        title: 'Estructura General del Módulo de Convocatoria y Botones Superiores',
        imgFile: '10_dispatch_console.jpg',
        imgCaption: 'Consola Técnica de Convocatoria dividida lógicamente en Paso 1, Paso 2 y Paso 3',
        boxTitle: 'Barra de Acciones Superiores y Métricas',
        items: [
            { head: 'Selector "🛠️ Consola Planner ⇄ 👁️ Showroom Novios"', body: 'Alterna entre tu tabla operativa de envíos y el simulador visual de iPhone para mostrar las plantillas a los novios.' },
            { head: 'Botón Verde "🔄 Sincronizar RSVPs Web"', body: 'Consulta en la nube todas las respuestas que los invitados llenaron desde su invitación digital y actualiza automáticamente confirmados, declinados, acompañantes, platillos y alergias.' },
            { head: 'Botón Azul "📥 Importar Excel / CSV"', body: 'Abre el importador masivo para subir tu hoja de cálculo en segundos.' },
            { head: 'Botón "🖨️ Imprimir Bitácora (PDF)"', body: 'Genera el padrón maestro impreso con estatus de envío, confirmación y número de pases por familia.' },
            { head: 'Botón "⚡ Enviar en Lote a Pendientes"', body: 'Abre el despachador automático/programado para enviar por Meta Cloud API a todos los invitados que aún están en estatus "Por Mandar".' },
            { head: '6 Tarjetas de Conteo Superior', body: 'Muestran en tiempo real: Total Familias (y pases), Enviadas, Por Mandar, Confirmadas, Declinaciones (pases liberados) y Tasa de Respuesta %.' }
        ],
        tip: 'El flujo ideal es siempre en orden descendente: Paso 1 (Dar de alta o importar familias) → Paso 2 (Elegir etapa de mensaje) → Paso 3 (Enviar individual o en lote).'
    });

    // =====================================================================
    // SLIDE 11: MÓDULO 3B — ALTA INDIVIDUAL (+ REGISTRAR FAMILIA)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 11,
        tag: 'Módulo 3 · Paso 1A: Registro Manual (modalGuest)',
        title: 'Modal "+ Registrar Familia / Invitado" y Candado de Pases',
        imgFile: '11_modal_register_guest.jpg',
        imgCaption: 'Se abre al pulsar "+ Registrar Familia / Invitado" o al editar un invitado existente',
        boxTitle: 'Guía Campo por Campo del Registro',
        items: [
            { head: 'Nombre de Familia o Titular (Obligatorio)', body: 'Cómo se personalizará el saludo automático en WhatsApp y en su invitación (ej. "Familia Garza Morales" o "Lic. Roberto Cantú").' },
            { head: 'Lada + Teléfono WhatsApp (Anti-Duplicados)', body: 'Selecciona código de país (+52 México por defecto, +1 EUA, +34 España, etc.) y escribe los 10 dígitos. El sistema valida automáticamente que ese número no esté repetido en otra familia.' },
            { head: 'Cantidad de Pases Reservados', body: 'Define cuántos lugares máximos autorizas a esta familia (ej. 2 pases). Al abrir su link personalizado, el invitado verá ese tope exacto y no podrá agregarse invitados extra.' },
            { head: 'Campos Opcionales (Acompañante, Menú, Alergias)', body: 'No necesitas llenarlos al inicio: nacen pendientes y se completan solos cuando el invitado confirma en su invitación web (aunque puedes editarlos manualmente cuando quieras).' }
        ],
        tip: 'Cada invitado nuevo registrado nace automáticamente con estatus RSVP "⏳ Pendiente" y estatus WhatsApp "Por Mandar" para que no se mezcle con los ya enviados.'
    });

    // =====================================================================
    // SLIDE 12: MÓDULO 3C — IMPORTADOR MASIVO EXCEL / CSV
    // =====================================================================
    addSingleShotSlide({
        pageNum: 12,
        tag: 'Módulo 3 · Paso 1B: Carga Masiva (modalImportGuests)',
        title: 'Modal "📥 Importar Invitados (Excel / CSV)" Paso a Paso',
        imgFile: '12_modal_import_excel.jpg',
        imgCaption: 'Importador compatible con archivos .XLSX, .XLS, .CSV y copiado directo desde Google Sheets',
        boxTitle: 'Cómo Realizar una Importación Perfecta',
        items: [
            { head: '1. Botón Azul "📥 Descargar Plantilla CSV"', body: 'Descarga el formato modelo con las 7 columnas compatibles (también incluida en versión Excel .XLSX dentro de tu correo de bienvenida).' },
            { head: '2. Subir Archivo o Pegar Celdas', body: 'Usa "Choose File" para seleccionar directo tu Excel (.xlsx/.xls) o .csv (respeta acentos y ñ automáticamente), o bien copia filas en Excel/Sheets y pégalas en el cuadro de texto.' },
            { head: '3. Opción "Agregar a la lista existente"', body: 'Recomendada para cargas parciales: conserva tus invitados actuales y omite automáticamente cualquier teléfono que ya exista en la boda.' },
            { head: '4. Opción "Reemplazar lista completa"', body: 'Borra el padrón anterior (pidiendo confirmación de seguridad) y deja únicamente los invitados del nuevo archivo.' },
            { head: '5. Tabla de Vista Previa y Confirmación', body: 'Verifica en la tabla inferior cuántos invitados y pases detectó el sistema antes de pulsar el botón verde "🚀 Importar Invitados".' }
        ],
        tip: 'Si en tu Excel dejas vacías las columnas de Menú y Mesa Opcional, todos entrarán como "Pendientes" listos para recibir su primera invitación por WhatsApp.'
    });

    // =====================================================================
    // SLIDE 13: MÓDULO 3D — PASO 2 (ETAPAS) Y PASO 3 (ACCIONES EN TABLA)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 13,
        tag: 'Módulo 3 · Paso 2 y Paso 3: Plantillas y Tabla Operativa',
        title: 'Selección de Etapa de Mensaje y Botones por Fila de Invitado',
        imgFile: '10b_dispatch_steps2_3.jpg',
        imgCaption: 'Selector de Etapas Meta Cloud API (Paso 2) y Tabla de Gestión Individual (Paso 3)',
        boxTitle: 'Etapas y Acciones Individuales en la Tabla',
        items: [
            { head: 'Selector de Etapas (Paso 2)', body: 'Elige qué vas a comunicar hoy:\n1) Invitación Oficial (3 estilos aprobados por Meta)\n2) Recordatorio RSVP (para quienes no han respondido)\n3) Pase de Mesa / QR Recepción\n4) Aviso de Logística / Clima / Transporte\n5) Agradecimiento de Regalo.' },
            { head: 'Filtros Rápidos y Ordenamiento', body: 'Filtra la tabla en 1 clic por: Todos, Por Mandar, Enviados sin respuesta, Confirmados o Declinaron; ordena de A-Z, Z-A o por Mayor número de Pases.' },
            { head: 'Botón Enviar WhatsApp (Por Invitado)', body: 'Dispara el mensaje oficial con sus variables dinámicas (nombre, pases, fecha, sede y link personalizado) y marca automáticamente la fecha y hora de envío.' },
            { head: 'Modales de Platillos y Declinación', body: 'Desde las acciones de cada fila puedes abrir el modal de Reasignación de Menú/Alergias (modalMenuReassign), confirmar manualmente o registrar una Declinación (modalDeclineRsvpConfirm) liberando esos pases.' }
        ],
        tip: 'Usa el filtro "Enviados sin respuesta" 20 días antes del evento y cambia la etapa a "Recordatorio RSVP" para dar seguimiento puntual solo a quienes faltan de contestar.'
    });

    // =====================================================================
    // SLIDE 14: MÓDULO 3E — ENVÍO EN LOTE / PROGRAMADO Y SHOWROOM NOVIOS
    // =====================================================================
    addDualShotSlide({
        pageNum: 14,
        tag: 'Módulo 3 · Automatización Masiva y Vista Previa',
        title: 'Modal "⚡ Enviar en Lote / Programar" y Sub-vista "👁️ Showroom Novios"',
        leftImg: '13_modal_batch_dispatch.jpg',
        leftCap: 'Modal "⚡ Despacho Masivo y Programado" (batchDispatchModal)',
        rightImg: '14_dispatch_showroom.jpg',
        rightCap: 'Sub-vista "👁️ Showroom Novios" (Simulador Interactivo de iPhone)',
        cards: [
            {
                head: 'Envío en Lote Inmediato',
                body: 'Toma únicamente a las familias pendientes de envío y despacha sus plantillas oficiales vía Meta Cloud API con intervalos progresivos de protección y bitácora de entrega en tiempo real (ID de entrega por invitado).'
            },
            {
                head: 'Programar Fecha/Hora + Radar',
                body: 'Puedes elegir una fecha y hora futura para el despacho. El sistema consulta el Radar Centralizado de Envíos para garantizar que no choque con otra campaña activa y reserva tu ventana con margen de enfriamiento.'
            },
            {
                head: 'Showroom para Aprobación',
                body: 'Al pulsar "👁️ Showroom Novios" arriba a la derecha, se muestra un iPhone interactivo con las burbujas exactas de WhatsApp para que los novios aprueben la redacción antes de lanzar el envío masivo.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 15: MÓDULO 4A — DISTRIBUCIÓN DE MESAS 2D (LIENZO INTERACTIVO)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 15,
        tag: 'Módulo 4 · Arquitectura de Salón (tab-seating)',
        title: 'Cómo Operar el Croquis Interactivo de Mesas 2D (Drag & Drop)',
        imgFile: '15_seating_2d.jpg',
        imgCaption: 'Lienzo espacial 2D a la derecha + Columna de familias confirmadas sin mesa a la izquierda',
        boxTitle: 'Controles del Lienzo y Asignación de Sillas',
        items: [
            { head: 'Columna Izquierda ("Confirmados sin Mesa")', body: 'Muestra automáticamente a todas las familias con estatus Confirmado que aún no tienen mesa asignada, indicando cuántos pases ocupa cada una.' },
            { head: 'Asignación Drag & Drop', body: 'Arrastra cualquier familia hacia la mesa deseada. El contador de sillas de esa mesa (ej. 8/10 pax) se actualiza al instante e impide exceder la capacidad máxima.' },
            { head: 'Elementos Arquitectónicos del Salón', body: 'Agrega y mueve libremente en el plano 2D la Pista de Baile, Escenario DJ/Grupo, Mesa de Honor, Barra de Coctelería o Entrada Principal para orientar a los novios.' },
            { head: 'Semáforo de Alergias en Mesas', body: 'Si sientas a un invitado con restricción alimentaria (ej. Celíaco o Alergia a Mariscos), la mesa se marca con insignia de alerta para aviso inmediato de cocina.' },
            { head: 'Controles de Zoom y Desasignación', body: 'Usa los botones +/- para acercar salones grandes, y el botón "✕" junto al nombre dentro de una mesa si deseas devolver esa familia a la lista de pendientes por sentar.' }
        ],
        tip: 'Tus novios también pueden ayudarte a acomodar a sus amigos y familiares en este mismo Plano 2D desde su Portal de Novios si les dejas encendido el interruptor de Mesas.'
    });

    // =====================================================================
    // SLIDE 16: MÓDULO 4B — MODALES DE MESAS Y HOJA DE CAPITÁN DE MESEROS
    // =====================================================================
    addSingleShotSlide({
        pageNum: 16,
        tag: 'Módulo 4 · Modales de Configuración e Impresión',
        title: 'Modales "+ Agregar/Editar Mesa" y "🖨️ Hoja de Capitán de Meseros"',
        imgFile: '16_modal_captain_table.jpg',
        imgCaption: 'Vista previa de impresión oficial para Capitán de Meseros y Banquete (modalCaptainPrint)',
        boxTitle: 'Modales Disponibles dentro de Mesas 2D',
        items: [
            { head: 'Botón "+ Agregar Mesa" (modalNewTable)', body: 'Crea mesas nuevas definiendo su nombre (ej. "Mesa 12 - Amigos Novio"), geometría (Redonda, Rectangular, Imperial o Media Luna) y número exacto de sillas (de 2 a 24 personas).' },
            { head: 'Botón "⚙️ Cambiar Forma & Capacidad" (modalEditTable)', body: 'Al seleccionar cualquier mesa existente en el plano puedes cambiar su forma o ampliar/reducir lugares (valida que no bajes la capacidad por debajo de los ya sentados).' },
            { head: 'Edición de Pista y Escenario (modalEditDecorElement)', body: 'Haz clic sobre cualquier elemento decorativo del croquis para cambiar su etiqueta, dimensiones o rotación en el plano.' },
            { head: 'Botón "🖨️ Hoja Capitán de Meseros" (modalCaptainPrint)', body: 'Abre la Orden de Servicio Oficial lista para imprimir en PDF: desglosa mesa por mesa quiénes se sientan ahí, cuántos pases son, qué platillo pidió cada uno y resalta en color las alergias.' }
        ],
        tip: 'Imprime 2 juegos de la Hoja de Capitán el viernes previo al evento: uno para el Capitán de Meseros en piso y otro para la Hostess en recepción.'
    });

    // =====================================================================
    // SLIDE 17: MÓDULO 5 — PROVEEDORES, ANTICIPOS Y RECORDATORIOS
    // =====================================================================
    addDualShotSlide({
        pageNum: 17,
        tag: 'Módulo 5 · Control Presupuestal Interno (tab-vendors)',
        title: 'Directorio de Proveedores, Registro de Abonos y Alertas WhatsApp',
        leftImg: '17_vendors.jpg',
        leftCap: 'Tarjetas de proveedores con CLABE copiable, energía y cronograma de pagos',
        rightImg: '18_modal_vendor.jpg',
        rightCap: 'Modal "+ Nuevo Proveedor" (modalNewVendor)',
        cards: [
            {
                head: 'Alta y Edición (modalNewVendor)',
                body: 'Registra nombre comercial, categoría (Banquete, Foto, Flores, Audio), contacto, teléfono, RFC, Banco/CLABE (con botón "📋 Copiar"), monto total contratado, hora de montaje y requerimiento eléctrico (ej. Planta 220V).'
            },
            {
                head: 'Abonos ("➕ Abonar / Liquidar")',
                body: 'Abre modalVendorPayment: registras cada anticipo o pago intermedio indicando fecha, monto y método (SPEI, Tarjeta, Efectivo). El sistema descuenta el saldo pendiente en automático.'
            },
            {
                head: 'Alertas ("💬 Recordatorio WhatsApp")',
                body: 'En cada pago por vencer aparece el botón verde que abre modalVendorPaymentReminder (avisos a 15 días, 72h o urgentes) para avisar a los novios o al proveedor con mensaje pre-redactado.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 18: MÓDULO 6 — EXPEDIENTE DE CONTRATOS Y VISOR INTERACTIVO
    // =====================================================================
    addDualShotSlide({
        pageNum: 18,
        tag: 'Módulo 6 · Resguardo Jurídico (tab-contracts)',
        title: 'Expediente Digital de Contratos y Visor Escaneado con Zoom/Rotación',
        leftImg: '19_contracts.jpg',
        leftCap: 'Bóveda de contratos firmados con miniaturas y envío rápido por WhatsApp',
        rightImg: '20_modal_contract_upload.jpg',
        rightCap: 'Modal "📤 Subir Contrato Escaneado / PDF" (openUploadContractModal)',
        cards: [
            {
                head: 'Subir Contrato (Modal de Carga)',
                body: 'Pulsa "+ Subir Contrato": indica título del servicio, proveedor/contraparte, monto amparado, fecha de firma, notas de cláusulas clave y adjunta el PDF o fotografía del contrato firmado.'
            },
            {
                head: 'Visor de Escaneos en Pantalla Completa',
                body: 'Al hacer clic sobre cualquier contrato se abre el visor profesional con botones de "🔍+ Acercar", "🔍- Alejar", "↺ 100%", "↷ Rotar 90°", "⛶ Pantalla Completa" y "↗ Abrir en Pestaña Nueva".'
            },
            {
                head: 'Compartir en 1 Clic por WhatsApp',
                body: 'Cada tarjeta incluye el botón verde "💬" para compartir al instante los datos del contrato con tu coordinadora de piso o con la pareja ante cualquier duda el día del montaje.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 19: MÓDULO 7 — COMPROBANTES SPEI Y PORTAL DE BODAS DESTINO
    // =====================================================================
    addDualShotSlide({
        pageNum: 19,
        tag: 'Módulo 7 · Regalos y Cobranza Destino (tab-finance)',
        title: 'Validación de Transferencias SPEI y Portal de Pagos del Invitado',
        leftImg: '21_finance_spei.jpg',
        leftCap: 'Bandeja de comprobantes SPEI, barra de Luna de Miel y pagos de Boda Destino',
        rightImg: '22_modal_guest_portal.jpg',
        rightCap: 'Proceso Externo: Portal Individual del Invitado (?portal=ID)',
        cards: [
            {
                head: 'Validar Regalos SPEI',
                body: 'Revisa cada aportación enviada por los invitados: pulsa "🔍 Ver Comprobante" (modalViewProofViewer) para inspeccionar la captura bancaria y haz clic en "✓ Aprobar" para sumarla a la meta de Luna de Miel.'
            },
            {
                head: 'Registro Manual de Regalo',
                body: 'Si un familiar entrega un sobre o transferencia directa a los novios, regístralo con "+ Registrar Aportación" (modalSimulateVoucher) para mantener la contabilidad íntegra.'
            },
            {
                head: 'Portal Individual Boda Destino',
                body: 'En bodas en playa/destino, cada familia tiene un link único (?portal=ID) que abre su estado de cuenta personal de hotel/evento para consultar su saldo y subir sus abonos mensuales.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 20: MÓDULO 8 — CALCULADORA DE BARRA Y CONCILIACIÓN DE BOTELLAS
    // =====================================================================
    addSingleShotSlide({
        pageNum: 20,
        tag: 'Módulo 8 · Mixología & Cava (tab-barcalc)',
        title: 'Calculadora Matemática de Alcohol e Inventario de Descorche',
        imgFile: '23_barcalc.jpg',
        imgCaption: 'Cálculo automático por tipo de destilado y tabla de conciliación física de botellas',
        boxTitle: 'Cómo Calcular y Auditar la Barra del Evento',
        items: [
            { head: '1. Ajustar Variables del Evento', body: 'Define el número real de adultos bebedores, horas efectivas de fiesta y temperatura/clima (Cálido playa/jardín vs Templado/Frío salón cerrado).' },
            { head: '2. Lectura Automática de Cajas y Botellas', body: 'El motor calcula al instante cuántas botellas exactas comprar de Tequila, Whisky, Ron, Vodka, Ginebra, Vino Tinto, Vino Blanco/Rosado y Champaña para brindis.' },
            { head: '3. Botón "+ Agregar Etiqueta / Remisión" (modalNewBarItem)', body: 'Cuando los novios compran el alcohol a consignación o llevan sus botellas al recinto, registra cada etiqueta y cantidad entregada en bodega.' },
            { head: '4. Conciliación al Cierre de la Fiesta', body: 'Registra botellas abiertas/consumidas vs botellas cerradas intactas para firmar con el capitán de barra la devolución exacta sin pérdidas ni mermas.' },
            { head: '5. Orden de Compra e Inventario PDF', body: 'Imprime la lista exacta para que los novios coticen en mayoristas de vinos y licores.' }
        ],
        tip: 'Esta herramienta por sí sola suele ahorrarle a cada pareja entre $12,000 y $25,000 MXN en compras excesivas o botellas extraviadas en recepción.'
    });

    // =====================================================================
    // SLIDE 21: MÓDULO 9 — DESIGN STUDIO (ESTILO Y DIRECCIÓN DE ARTE)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 21,
        tag: 'Módulo 9 · Dirección Creativa (tab-designstudio)',
        title: 'Design Studio: Paleta Cromática HEX, Moodboard y Dossier PDF',
        imgFile: '24_design_studio.jpg',
        imgCaption: 'Tablero creativo compartido entre la Wedding Planner, los Novios y el equipo de Floristería',
        boxTitle: 'Botones y Flujo Creativo en Design Studio',
        items: [
            { head: 'Botón "+ Agregar Color" y "📋 Copiar HEX"', body: 'Construye la paleta oficial del evento con muestras reales de color. Al pulsar "📋" copias el código hexadecimal exacto para enviarlo a imprenta, diseño web e iluminación.' },
            { head: 'Zonas de Inspiración Visual ("+ Foto")', body: 'Agrega imágenes de referencia organizadas por categoría (Ceremonia, Centros de Mesa, Mesa de Novios, Iluminación, Pastel y Papelería) mediante URL o carga visual.' },
            { head: 'Lineamientos de Atmósfera y Dress Code', body: 'Documenta materiales protagonistas (lino, madera, velas, follaje), flores de temporada autorizadas y reglas de vestimenta para invitados.' },
            { head: 'Botón "🖨️ Imprimir Dossier de Estilo PDF"', body: 'Compila un documento editorial limpio con la paleta cromática y todas las referencias aprobadas para que floristas y montajistas trabajen sobre la misma línea.' }
        ],
        tip: 'Comparte el Dossier de Estilo PDF antes de la muestra de centro de mesa para alinear expectativas visuales entre la pareja y el diseñador floral.'
    });

    // =====================================================================
    // SLIDE 22: MÓDULO 10 — ÁLBUM COLABORATIVO QR Y PROCESO ALBUM.HTML
    // =====================================================================
    addSingleShotSlide({
        pageNum: 22,
        tag: 'Módulo 10 · Recuerdos en Tiempo Real (tab-album)',
        title: 'Álbum Colaborativo en Vivo, Modal "🖨️ Tarjeta QR" y Subida Móvil',
        imgFile: '25_album_qr_modal.jpg',
        imgCaption: 'Modal "🖨️ Tarjeta QR para Mesas" (modalTableQrViewer) abierto sobre la galería en vivo',
        boxTitle: 'Proceso Completo Antes, Durante y Post-Boda',
        items: [
            { head: '1. Antes del Evento ("🖨️ Descargar QR para Mesas")', body: 'Pulsa este botón para abrir modalTableQrViewer: genera el código QR real exclusivo de esta boda dentro de una tarjeta elegante lista para "🖨️ Imprimir" o "💾 Descargar PNG".' },
            { head: '2. Durante la Fiesta (Proceso externo album.html)', body: 'Coloca la tarjeta impresa en cada mesa o en la barra. Los invitados apuntan con la cámara de su celular, se abre album.html sin descargar ninguna app ni registrarse, eligen su mesa, escriben una dedicatoria y suben sus fotos.' },
            { head: '3. Moderación en Vivo', body: 'Todas las fotos aparecen en segundos dentro de tu módulo "Álbum Colaborativo". Si alguna foto sale borrosa o inapropiada, puedes borrarla con 1 clic.' },
            { head: '4. Descarga Maestra en .ZIP', body: 'Al día siguiente de la boda, tanto tú como los novios pueden descargar el paquete completo de fotografías en un archivo comprimido .ZIP.' }
        ],
        tip: 'También puedes proyectar la galería en una pantalla durante la cena o tornaboda para que los invitados vean sus propias fotos aparecer en vivo.'
    });

    // =====================================================================
    // SLIDE 23: MÓDULO 11 — PLAYLIST PARA EL DJ Y LISTA NEGRA
    // =====================================================================
    addSingleShotSlide({
        pageNum: 23,
        tag: 'Módulo 11 · Curaduría Musical (tab-playlist)',
        title: 'Briefing Musical para el DJ, Votaciones y Lista Negra (Do Not Play)',
        imgFile: '26_playlist_dj.jpg',
        imgCaption: 'Protocolo musical de momentos clave + Buzón de sugerencias + Canciones prohibidas',
        boxTitle: 'Cómo Armar la Escaleta Musical sin Errores',
        items: [
            { head: 'Canciones de Momentos Protocolarios', body: 'Registra título exacto, artista y versión/minuto de entrada para: Entrada de los Novios, Primer Vals, Baile con Papá/Mamá, Lanzamiento de Ramo y Última Canción.' },
            { head: 'Buzón Colaborativo de Invitados', body: 'Las canciones que los invitados sugieren al llenar su confirmación RSVP web se concentran aquí; los novios pueden votar con "❤️" sus favoritas para la pista.' },
            { head: 'Lista Negra ("🚫 Do Not Play")', body: 'Sección crítica para anotar artistas, canciones específicas o géneros musicales que los novios prohíben estrictamente tocar durante su boda.' },
            { head: 'Exportar Briefing Oficial de Cabina PDF', body: 'Genera una hoja técnica clara y directa para entregar al DJ o director de grupo versátil antes de iniciar pruebas de audio.' }
        ],
        tip: 'Deja encendido este módulo en el Portal de Novios: a las parejas les encanta llenarlo juntos desde casa y te entregan el protocolo musical 100% listo.'
    });

    // =====================================================================
    // SLIDE 24: MÓDULO 12 — CRONOGRAMA MINUTO A MINUTO (RUN OF SHOW)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 24,
        tag: 'Módulo 12 · Planeación Horaria Día D (tab-dayof)',
        title: 'Cronograma Minuto a Minuto, Plantillas y Minuta para Proveedores',
        imgFile: '27_dayof_schedule.jpg',
        imgCaption: 'Línea de tiempo operativa desde el montaje y Getting Ready hasta el desmontaje final',
        boxTitle: 'Modales y Herramientas de la Escaleta',
        items: [
            { head: 'Botón "📋 Cargar Plantilla" (modalPresetMilestones)', body: '¿Arrancas en blanco? Abre este modal para cargar en 1 clic una escaleta maestra completa (Montaje, Maquillaje, First Look, Ceremonia, Cóctel, Entrada, Banquete, Vals, Tornaboda).' },
            { head: 'Botón "+ Nuevo Hito" (modalNewMilestone)', body: 'Agrega bloques horarios personalizados indicando hora exacta, actividad, responsable en piso (Coordinadora A, DJ, Banquete), locación y notas de producción.' },
            { head: 'Edición y Check en Vivo (modalEditMilestone)', body: 'Ajusta horarios si la misa o el cóctel se recorren 15 minutos y marca con check cada actividad conforme se ejecuta.' },
            { head: 'Botón "🖨️ Minuta para Proveedores" (modalVendorsRunOfShow)', body: 'Abre el documento oficial sin datos financieros sensibles, listo para imprimir o mandar por WhatsApp al fotógrafo, videógrafo, DJ y chef.' }
        ],
        tip: 'Todos los hitos que captures aquí alimentan automáticamente el reloj en vivo del botón superior "⚡ Modo Día D" durante el sábado del evento.'
    });

    // =====================================================================
    // SLIDE 25: BOTÓN GLOBAL — MODO DÍA D (TORRE DE EMERGENCIA EN VIVO)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 25,
        tag: 'Operación en Vivo · Botón Superior "⚡ Modo Día D" (modalDayD)',
        title: 'Consola Nocturna de Ejecución en Vivo y Directorio SOS',
        imgFile: '28_modal_day_d_sos.jpg',
        imgCaption: 'Se abre desde cualquier pestaña pulsando "⚡ Modo Día D" en la barra superior',
        boxTitle: 'Diseñada para Operar con 1 Mano en el Evento',
        items: [
            { head: 'Interfaz Oscura Anti-Deslumbramiento', body: 'Pensada para que las coordinadoras la usen en iglesia, jardín o salón oscuro desde el celular sin encandilar durante la ceremonia o el vals.' },
            { head: 'Reloj Maestro e Hito Actual / Siguiente', body: 'Muestra la hora exacta al segundo y resalta qué está ocurriendo ahora mismo y cuántos minutos faltan para la siguiente entrada o servicio.' },
            { head: 'Buscador Instantáneo de Invitados en Piso', body: 'Si un invitado te pregunta en el pasillo en qué mesa está, escribe 3 letras de su nombre o apellido y te indica su mesa y pases al instante.' },
            { head: 'Directorio SOS de Proveedores (1-Tap)', body: 'Lista a todos los proveedores contratados de esa boda con requerimiento eléctrico y dos botones gigantes: "📞 Llamar" (marca directo en celular) y "💬 WhatsApp".' }
        ],
        tip: 'El día del evento deja abierto "⚡ Modo Día D" en tu teléfono principal y deja a tu recepcionista en puerta dentro del módulo "Control Acceso (Hostess)".'
    });

    // =====================================================================
    // SLIDE 26: MÓDULO 13 — CONTROL DE ACCESO EN PUERTA (HOSTESS QR)
    // =====================================================================
    addSingleShotSlide({
        pageNum: 26,
        tag: 'Módulo 13 · Recepción Sin Filas (tab-hostess)',
        title: 'Escáner QR para Hostess en Puerta y Bitácora de Ingresos',
        imgFile: '29_hostess_qr.jpg',
        imgCaption: 'Consola en vivo para recepcionistas en la entrada del salón o jardín',
        boxTitle: 'Cómo Realizar el Check-in de Invitados',
        items: [
            { head: '1. Escaneo de Cámara QR en Vivo', body: 'Al pulsar "📷 Iniciar Escáner QR", se activa la cámara trasera del celular o tablet de la hostess. El invitado muestra el pase QR recibido en su WhatsApp y se lee en menos de 1 segundo.' },
            { head: '2. Modal de Verificación (modalQrScanFeedback)', body: 'Despliega en pantalla grande: Nombre de la familia, estatus válido en verde, Mesa Asignada en tamaño gigante, alergias reportadas y cuántos pases ingresan.' },
            { head: '3. Entrada Parcial o Completa (Anti-Colados)', body: 'Si una familia de 4 pases llega primero con 2 personas, puedes registrar la entrada de 2 y quedan 2 disponibles; cuando los 4 ya entraron, el QR bloquea cualquier intento de reuso.' },
            { head: '4. Búsqueda Manual Ultrarrápida', body: 'Si algún adulto mayor olvidó su celular, la hostess escribe su apellido en el buscador superior y registra su check-in con 1 toque.' },
            { head: '5. Botón "📜 Bitácora de Accesos" (modalHostessAuditTrail)', body: 'Muestra el registro cronológico exacto (hora y minuto) de cada familia ingresada y el conteo en vivo de personas ya presentes dentro del recinto.' }
        ],
        tip: 'Puedes abrir sesión en 2 celulares simultáneos en una recepción grande (Puerta A y Puerta B) para recibir a 300 invitados en minutos sin filas.'
    });

    // =====================================================================
    // SLIDE 27: MÓDULO 14 — LOGÍSTICA, HOTELES, SHUTTLES Y VUELOS VIP
    // =====================================================================
    addSingleShotSlide({
        pageNum: 27,
        tag: 'Módulo 14 · Invitados Foráneos y Destino (tab-travel)',
        title: 'Hoteles Sede, Rutas de Transporte (Shuttles) y Modal de Vuelos',
        imgFile: '30_travel_hotels.jpg',
        imgCaption: 'Coordinación integral de hospedaje, transportación grupal y llegadas aéreas',
        boxTitle: 'Funciones de Hospitalidad y Traslados',
        items: [
            { head: 'Bloques de Hoteles Sede', body: 'Registra hoteles con convenio especial, tarifa preferencial por noche, código de reservación grupal, fecha de corte (release date) y teléfono/link directo de reservas.' },
            { head: 'Rutas y Horarios de Shuttles (Vans / Autobuses)', body: 'Documenta puntos de salida (Lobby Hotel → Iglesia → Hacienda → Regresos nocturnos cada hora), capacidad de unidades y nombre/celular del coordinador de transporte.' },
            { head: 'Botón "✈️ Registrar Vuelo / Traslado VIP" (modalAddFlight)', body: 'Abre el modal para capturar aerolínea, número de vuelo, fecha/hora de aterrizaje y terminal de padres, padrinos o invitados extranjeros que requieren chofer en aeropuerto.' }
        ],
        tip: 'Si habilitas el interruptor de "Logística & Hoteles" en el Portal de Novios, la pareja podrá consultar en todo momento el estatus de habitaciones y vuelos familiares.'
    });

    // =====================================================================
    // SLIDE 28: MÓDULO 15 — PORTAL DE NOVIOS, PERMISOS Y COPILOT
    // =====================================================================
    addDualShotSlide({
        pageNum: 28,
        tag: 'Módulo 15 · Configuración, Parejas y Asistencia IA (tab-settings)',
        title: 'Credenciales de Novios, Matriz de Permisos y Asistente Copilot',
        leftImg: '31_settings_couple_copilot.jpg',
        leftCap: 'Configuración del Portal de Novios + Ventana flotante PaseBoda Copilot',
        rightImg: '32_couple_portal_view.jpg',
        rightCap: 'Así luce la "👰 Vista Novios": limpia, emocionante y sin costos internos',
        cards: [
            {
                head: '1. Accesos Directos de la Pareja',
                body: 'En "⚙️ Configuración & Planes" defines para cada boda su Usuario único (ej. sofia-y-alejandro) y su Contraseña, con botón directo para enviárselos formateados por WhatsApp.'
            },
            {
                head: '2. Interruptores Granulares (10 Módulos)',
                body: 'Tú decides con switches individuales qué ve cada pareja (WhatsApp, Mesas 2D, CRM, SPEI, Álbum QR, Playlist, Hoteles, etc.) e incluso puedes cotizarles servicios digitales adicionales.'
            },
            {
                head: '3. Burbuja Flotante "🤖 Copilot"',
                body: 'En la esquina inferior derecha tienes siempre a PaseBoda Copilot: pulsa "🚀 Boda desde 0 (Paso a Paso)" o escríbele cualquier duda operativa para recibir guía inmediata con enlace directo al módulo.'
            }
        ]
    });

    // =====================================================================
    // SLIDE 29: DIRECTORIO DE LOS 9 REPORTES PDF Y SOPORTE DIRECTO
    // =====================================================================
    {
        const s = pptx.addSlide();
        addHeader(s, 'Referencia Rápida Final', 'Índice de los 9 Reportes Imprimibles PDF, Suscripción y Soporte VIP', 29);

        const pdfRows = [
            [
                { text: 'Reporte / Documento PDF', options: { bold: true, color: C.WHITE, fill: { color: C.NAVY }, fontSize: 9.5 } },
                { text: 'En qué Módulo se Encuentra', options: { bold: true, color: C.WHITE, fill: { color: C.NAVY }, fontSize: 9.5 } },
                { text: 'Botón Exacto para Generarlo y A Quién se Entrega', options: { bold: true, color: C.WHITE, fill: { color: C.NAVY }, fontSize: 9.5 } }
            ],
            ['1. Dossier Ejecutivo General', 'Torre de Control (Dashboard)', 'Botón superior "📄 Reporte Ejecutivo PDF" → Para juntas de avance con los Novios y el Recinto.'],
            ['2. Ficha Técnica de Cocina y Alergias', 'Torre de Control / Mesas 2D', 'Botón "👨‍🍳 Ficha Técnica Cocina" → Conteo exacto de platillos y alergias críticas para el Chef.'],
            ['3. Desglose Inteligente de Presupuesto', 'Torre de Control (Parte inferior)', 'Botón "🖨️ Imprimir Desglose" en el Estimador → Comparativa presupuestal para la pareja.'],
            ['4. Minuta de Actividades Pendientes', 'CRM Actividades (Kanban)', 'Botón superior "🖨️ Imprimir Reporte" → Lista de tareas de Planner y Novios con fechas límite.'],
            ['5. Bitácora Maestra de Convocatoria', 'Convocatoria & Envíos WhatsApp', 'Botón superior "🖨️ Imprimir Bitácora (PDF)" → Padrón completo de familias, pases y confirmaciones.'],
            ['6. Hoja de Capitán de Meseros', 'Distribución de Mesas 2D', 'Botón "🖨️ Hoja Capitán de Meseros" → Listado por mesa con platillos para capitanes y recepción.'],
            ['7. Orden de Compra y Barra Libre', 'Cálculo de Barra & Vinos', 'Botón de impresión del módulo → Cantidades de botellas y formato de conciliación de descorche.'],
            ['8. Dossier de Estilo + Tarjetas QR', 'Design Studio / Álbum QR', '"🖨️ Imprimir Dossier" (para florista/montaje) y "🖨️ Descargar QR para Mesas" (para imprimir tent cards).'],
            ['9. Briefing Cabina DJ + Minuta Día D', 'Playlist DJ / Cronograma Día D', 'PDF Musical con Lista Negra para el DJ y "🖨️ Minuta para Proveedores" con horarios minuto a minuto.']
        ];

        s.addTable(pdfRows, {
            x: 0.45, y: 1.18, w: 12.43,
            colW: [3.2, 2.85, 6.38],
            rowH: 0.42,
            fontSize: 8.9,
            fontFace: 'Arial',
            color: C.TEXT_DARK,
            border: { type: 'solid', pt: 0.5, color: C.BORDER },
            fill: { color: C.WHITE },
            valign: 'middle'
        });

        s.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 5.95, w: 12.43, h: 1.05, fill: { color: C.NAVY }, rectRadius: 0.1 });
        s.addText(
            '🛟 Gestión de Cuenta y Soporte Directo PaseBoda:\n' +
            '• Administrar o pausar renovación de tu plan: Entra a "⚙️ Configuración & Planes" → botón "🛑 Desactivar mi plan" (conservas acceso hasta el último día pagado).\n' +
            '• Asistencia técnica personalizada: WhatsApp Directo +52 81 2219 9352  |  Correo: bienvenida@paseboda.com  |  Portal: https://paseboda.com',
            {
                x: 0.7, y: 6.03, w: 11.95, h: 0.9,
                fontSize: 9.8, color: C.GOLD_LIGHT, valign: 'middle', fontFace: 'Arial', lineSpacingMultiple: 1.25
            }
        );
    }

    const pptxPath = path.join(OUT_DIR, 'Guia_Completa_PaseBoda.pptx');
    await pptx.writeFile({ fileName: pptxPath });
    const sizeKb = Math.round(fs.statSync(pptxPath).size / 1024);
    console.log(`✓ Generado Manual Operativo Completo (29 diapositivas): ${pptxPath} (${sizeKb} KB)`);
}

(async () => {
    buildTemplates();
    await buildPresentation();
})();
