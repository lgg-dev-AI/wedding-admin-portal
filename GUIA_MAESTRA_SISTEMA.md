# 📖 GUÍA MAESTRA DEL SISTEMA: PASEBODA & TORRE DE CONTROL SAAS
**Antigravity Web Studio · Documento Oficial de Arquitectura Comercial y Operativa**
*Versión: 3.0.0 · Propietario: Luis (Master Developer)*

---

## 🎯 1. VISIÓN GENERAL DE LA PLATAFORMA

**PaseBoda** (`https://paseboda.com`) es una plataforma **SaaS B2B2C** integral de planeación, logística nupcial y control de acceso en vivo diseñada en dos niveles:
1. **B2B (Antigravity Web Studio → Wedding Planners):** Suscripciones recurrentes (**Signature Pro** y **Atelier Elite**, mensuales o anuales) para agencias que coordinan múltiples bodas simultáneas.
2. **B2C (Parejas / Evento Individual):** **Pase Boda Única** de pago único anual para novios o coordinadores de un solo evento, además del **Portal de Novios** colaborativo habilitado por cada Wedding Planner.

El sistema opera bajo **3 roles estrictamente aislados con autenticación en servidor**:
- `💎 Master Developer` (Administración Central): Control de clientes, suscripciones Stripe, analíticas SaaS, radar global de WhatsApp y respaldos.
- `👑 Wedding Planner` (Agencia Cliente): Torre de control multi-boda, convocatoria oficial por WhatsApp Meta Cloud API, croquis 2D, contratos, finanzas y operación Día D.
- `👰 Vista Novios` (Pareja): Experiencia curada y limpia para revisar confirmaciones RSVP, acomodar mesas, validar regalos SPEI, álbum QR y playlist.

---

## 🧭 2. MAPA COMPLETO DE VISTAS Y MÓDULOS REALES (`index.html`)

### 💎 VISTA: MASTER DEVELOPER (Administración Central)
*Autenticación validada en servidor (`/api/auth`) mediante variables de entorno seguras.*

| Módulo / Pestaña | ID Técnico | Función Operativa |
| :--- | :--- | :--- |
| **💎 Planners, Cobranza & Stripe** | `dev-clients` | Consola central de agencias: alta rápida, estatus de cobro (`paid`, `trial_30_days`, `reminder_3w`, `due_72h`, `due_24h`, `grace_period`, `overdue`), bloqueo/desbloqueo en 1 clic y sincronización en la nube. |
| **📈 Métricas SaaS** | `dev-analytics` | KPIs financieros en vivo: MRR/ARR proyectado, distribución por plan, retención, corte contable PDF y bitácora de pagos confirmados por Stripe. |
| **💾 Respaldos de Base de Datos** | `backups` | Exportación e importación maestra `.JSON` multi-tenant de clientes, configuraciones y bodas. |
| **📡 Radar de Envíos WhatsApp** | `dev-radar` | Semáforo centralizado de colisiones y concurrencia (`PaseBoda ⇄ Atelier Studio`) para proteger la línea oficial de Meta Cloud API en despachos masivos. |

---

### 👑 VISTA: WEDDING PLANNER (Suite Completa Multi-Boda)

| Grupo | Módulo / Pestaña | ID Técnico | Qué hace y para qué sirve |
| :--- | :--- | :--- | :--- |
| **1. Control** | **📊 Torre de Control (Dash)** | `dashboard` | Resumen ejecutivo del evento: cuenta regresiva, aforo confirmado vs meta, desglose de menús/alergias, alertas rápidas y generación de Reporte Ejecutivo PDF. |
| **1. Control** | **📋 CRM Actividades (Kanban)** | `kanban` | Tablero interactivo Drag & Drop por etapas de planeación (12 meses antes hasta Día D) con responsables, fechas límite y progreso. |
| **2. Invitados** | **📲 Convocatoria & Envíos WhatsApp** | `dispatch` | Padrón maestro de familias, importador inteligente Excel/CSV (`.xlsx`, `.xls`, `.csv`), sincronización de RSVPs web en vivo y envíos individuales, en lote o programados vía Meta Cloud API + Showroom de vista previa. |
| **2. Invitados** | **🪑 Distribución de Mesas 2D** | `seating` | Croquis interactivo del salón (mesas redondas, imperiales, rectangulares, pista, escenario), asignación Drag & Drop con alertas de alergias e impresión de Hoja de Capitán de Meseros. |
| **3. Finanzas** | **🏢 Proveedores & Anticipos** | `vendors` | Directorio confidencial de proveedores, montos contratados, calendario de abonos, saldos por liquidar y contactos de emergencia. |
| **3. Finanzas** | **📑 Expediente & Contratos** | `contracts` | Bóveda documental de contratos firmados, anexos técnicos, cláusulas clave y estados de liquidación por proveedor. |
| **3. Finanzas** | **💳 Comprobantes & SPEI** | `finance` | Mesa de regalos en efectivo/transferencia y control de pagos en bodas destino, con validación de comprobantes bancarios SPEI. |
| **3. Finanzas** | **🍾 Cálculo de Barra & Vinos** | `barcalc` | Calculadora algorítmica de botellas (destilados, vino, champaña y mezcladores) según aforo, clima y duración, más conciliación de descorche. |
| **4. Experiencia** | **🎨 Design Studio (Estilo)** | `designstudio` | Moodboard editorial, paleta cromática nupcial, tipografías, concepto floral y exportación de Dossier de Diseño en PDF. |
| **4. Experiencia** | **📸 Álbum Colaborativo (QR)** | `album` | Galería en vivo en la nube: genera tarjetas imprimibles con código QR para las mesas donde los invitados suben fotos en tiempo real. |
| **4. Experiencia** | **🎵 Playlist para el DJ** | `playlist` | Briefing musical oficial: canciones de momentos cumbre (Entrada, Vals, Brindis), sugerencias de invitados y Lista Negra (*Do Not Play*). |
| **5. Día D** | **⏱️ Cronograma Minuto a Minuto** | `dayof` | Escaleta operativa *Run of Show* en tiempo real con reloj maestro, responsables de staff y exportación de Minuta Oficial para Proveedores. |
| **5. Día D** | **📱 Control Acceso (Hostess)** | `hostess` | Recepción digital en puerta con lector QR en vivo: valida pases confirmados, muestra mesa asignada, registra check-in al instante y evita colados. |
| **5. Día D** | **✈️ Logística, Hoteles & Shuttles** | `travel` | Coordinación para invitados foráneos y bodas destino: bloques de habitaciones, códigos de tarifa preferencial, vuelos y rutas de transporte. |
| **6. Ajustes** | **⚙️ Configuración & Planes** | `settings` | Suscripción Stripe, credenciales directas del Portal de Novios (`usuario` / `contraseña`) y matriz granular de permisos y cotización de servicios para la pareja. |

---

### 👰 VISTA: PORTAL DE NOVIOS (Experiencia para la Pareja)
- Acceso directo con el usuario y contraseña configurados por su Wedding Planner (ej. `sofia-y-alejandro` / clave personalizada).
- Visualizan únicamente los módulos autorizados por su Planner (Convocatoria/Showroom, Mesas 2D, Comprobantes SPEI, Design Studio, Álbum QR, Playlist, Contratos autorizados).
- **Aislamiento financiero estricto:** Jamás ven márgenes internos de proveedores, cobranza SaaS ni herramientas administrativas de la agencia.

---

## 💳 3. CATÁLOGO OFICIAL DE PLANES Y PRECIOS VIGENTES

| Plan Oficial | Identificador | Inversión MXN | Modalidad | Capacidad y Beneficios Clave |
| :--- | :--- | :--- | :--- | :--- |
| **🥈 Plan Signature Pro** | `intermediate` / `intermediate_annual` | **$1,990 / mes**<br>ó **$19,900 / año** *(2 meses gratis)* | Suscripción automática Stripe | **1 a 10 bodas simultáneas** · Invitaciones Web, Envíos WhatsApp Meta Cloud API, Mesas 2D, Kanban, Contratos, Hostess QR en vivo, Álbum QR y Playlist DJ. |
| **👑 Plan Atelier Elite** | `elite` / `elite_annual` | **$3,290 / mes**<br>ó **$32,900 / año** *(2 meses gratis)* | Suscripción automática Stripe | **Hasta 15 bodas simultáneas** · Todo Signature Pro + **Marca Blanca Total**, Calculadora de Barra & Vinos, Design Studio completo, Dossiers PDF ilimitados y Soporte VIP prioritario. |
| **💍 Pase Boda Única** | `single_wedding` | **$4,820 pago único** | Pago único Stripe (vigencia 12 meses) | **1 sola boda activa durante 12 meses** · Acceso operativo completo para parejas o coordinador de un único evento (con candado anti-abuso por teléfono y sin marca blanca de agencia). |
| **⏳ Prueba Gratuita** | `trial_30_days` | **$0 MXN** (30 días) | Cortesía de exploración | Acceso por 30 días para explorar interfaz, Mesas 2D, Kanban y vista previa de reportes con marca de agua (bloquea envíos WhatsApp API, descargas PDF finales y modo Hostess/Día D en vivo hasta activar plan). |

---

## 🔐 4. ARQUITECTURA DE PAGOS, PERSISTENCIA Y KIT DE BIENVENIDA

1. **Cobros Reales con Stripe Checkout + Webhook (`/api/create-checkout-session` y `/api/stripe-webhook`):**
   - Las suscripciones mensuales y anuales crean una sesión `mode: 'subscription'` en vivo en Stripe; el Pase Boda Única crea una sesión `mode: 'payment'`.
   - El webhook firmado (`STRIPE_WEBHOOK_SECRET`) procesa de forma idempotente `checkout.session.completed`, `invoice.payment_succeeded`, `invoice.payment_failed` y `customer.subscription.deleted`.
2. **Persistencia en la Nube (`/api/state`, `/api/auth`, `/api/rsvp`, `/api/album`, `/api/radar-locks`):**
   - Todos los usuarios, contraseñas con hash seguro, suscripciones, bodas, confirmaciones RSVP, fotos del álbum y bloqueos del radar se respaldan en almacenamiento persistente en la nube (`paseboda-db` / driver SQL compatible con Supabase/Postgres), manteniendo caché local rápida en el navegador para fluidez instantánea.
3. **Envío Automático del Kit de Bienvenida (`/api/send-welcome-kit`):**
   - Al confirmarse el pago de cualquier plan en Stripe, Resend envía automáticamente desde `PaseBoda <bienvenida@paseboda.com>` el correo oficial de bienvenida adjuntando:
     - `Guia_Completa_PaseBoda.pptx` (Manual visual ejecutivo paso a paso).
     - `Plantilla_Invitados_PaseBoda.xlsx` y respaldo `.csv` con las 7 columnas exactas del importador oficial.
