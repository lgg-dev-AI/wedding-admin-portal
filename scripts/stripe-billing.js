// ==========================================================================
// STRIPE BILLING & OFFICIAL CHECKOUT SUBSCRIPTION ENGINE (PASEBODA SAAS)
// PLANES OFICIALES: SIGNATURE PRO ($1,990/mes) | ATELIER ELITE ($3,290/mes) | PASE BODA ÚNICA ($4,820 MXN)
// ==========================================================================

const STRIPE_CONFIG = {
    PUBLISHABLE_KEY: 'pk_live_51UNz1uAdpeAmDZgy15MIhQs94SBjzasX0IpvLxzdjfGAHhklKepycExYLsCcmpxpZVMO1bew0N9FoHaTIRZ3dTfl00YiZe5dYz',
    PLANS: {
        intermediate: { id: 'price_signature', name: 'Plan Signature Pro (1-10 Bodas · Mensual)', amount: 1990, currency: 'mxn', maxWeddings: 10, period: 'month', durationDays: 30 },
        intermediate_annual: { id: 'price_signature_annual', name: 'Plan Signature Pro (1-10 Bodas · Anual · 2 Meses Gratis)', amount: 19900, currency: 'mxn', maxWeddings: 10, period: 'year', durationDays: 365 },
        elite: { id: 'price_atelier', name: 'Plan Atelier Elite (1-15 Bodas · Marca Blanca · Mensual)', amount: 3290, currency: 'mxn', maxWeddings: 15, period: 'month', durationDays: 30 },
        elite_annual: { id: 'price_atelier_annual', name: 'Plan Atelier Elite (1-15 Bodas · Marca Blanca · Anual · 2 Meses Gratis)', amount: 32900, currency: 'mxn', maxWeddings: 15, period: 'year', durationDays: 365 },
        single_wedding: { id: 'price_single_wedding', name: 'Pase Boda Única (1 Evento Exclusivo · 12 Meses)', amount: 4820, currency: 'mxn', maxWeddings: 1, period: 'one_time', durationDays: 365 }
    }
};

let stripe = null;
let activeCheckoutPlan = 'intermediate';

function initStripeBilling() {
    if (typeof Stripe !== 'undefined') {
        stripe = Stripe(STRIPE_CONFIG.PUBLISHABLE_KEY);
    }
    checkStripeCheckoutReturnUrl();
}

function openStripeCheckoutModal(planTier = 'intermediate', cycle = null) {
    let resolvedCycle = cycle;
    if (!resolvedCycle && typeof currentBillingCycleMode !== 'undefined') {
        resolvedCycle = currentBillingCycleMode;
    }
    let planKey = planTier;
    if (resolvedCycle === 'annual' && !planKey.includes('_annual') && planTier !== 'single_wedding') {
        planKey = `${planTier}_annual`;
    } else if (resolvedCycle === 'monthly') {
        planKey = planTier.replace('_annual', '');
    }

    activeCheckoutPlan = planKey;
    const plan = STRIPE_CONFIG.PLANS[planKey] || STRIPE_CONFIG.PLANS[planTier] || STRIPE_CONFIG.PLANS.intermediate;

    const modal = document.getElementById('modalStripeCheckout');
    if (!modal) return;

    const periodLabel = plan.period === 'one_time'
        ? 'Pago Único (12 meses de vigencia para 1 sola boda)'
        : (plan.period === 'year' ? 'año (12 meses · 2 meses gratis)' : 'mes (renovación automática)');

    const titleEl = document.getElementById('stripePlanTitle');
    const priceEl = document.getElementById('stripePlanPrice');
    const btnTextEl = document.getElementById('stripePayBtnText');

    if (titleEl) titleEl.innerText = plan.name;
    if (priceEl) priceEl.innerText = `$${plan.amount.toLocaleString('es-MX')} MXN / ${periodLabel}`;
    if (btnTextEl) btnTextEl.innerText = `Continuar a Pago Seguro Stripe ($${plan.amount.toLocaleString('es-MX')} MXN)`;

    const activeEmail = sessionStorage.getItem('antigravity_user_email') || sessionStorage.getItem('antigravity_logged_user') || '';
    let activeAgency = sessionStorage.getItem('antigravity_agency_name') || '';

    if (!activeAgency && activeEmail) {
        const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
        const client = clients.find(c => (c.email || '').toLowerCase() === activeEmail.toLowerCase());
        if (client) activeAgency = client.agencyName;
    }

    const emailInput = document.getElementById('stripeCardEmail');
    if (emailInput && activeEmail && activeEmail !== 'antigravitywebstudio@hotmail.com') {
        emailInput.value = activeEmail;
    }
    const agencyInput = document.getElementById('stripeCardAgency');
    if (agencyInput && activeAgency) {
        agencyInput.value = activeAgency;
    }
    const phoneInput = document.getElementById('stripeCardPhone');
    const savedPhone = sessionStorage.getItem('antigravity_reg_phone') || sessionStorage.getItem('antigravity_user_phone') || '';
    if (phoneInput && savedPhone) {
        phoneInput.value = savedPhone;
    }

    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.pointerEvents = 'auto';
    modal.style.zIndex = '999999';

    renderStripeHostedNotice(plan);
}

function closeStripeCheckoutModal() {
    const modal = document.getElementById('modalStripeCheckout');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
        modal.style.opacity = '0';
        modal.style.pointerEvents = 'none';
    }
}

function renderStripeHostedNotice(plan) {
    const cardContainer = document.getElementById('stripeCardElementContainer');
    if (!cardContainer) return;

    const modeBadge = plan && plan.period === 'one_time'
        ? '🔒 Cobro único seguro · Vigencia de 12 meses'
        : '🔄 Suscripción automática con factura y cancelación en 1 clic';

    cardContainer.innerHTML = `
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px 14px; font-size:0.8rem; color:#334155; line-height:1.45;">
            <div style="font-weight:800; color:#0f172a; margin-bottom:4px;">🛡️ Pasarela Oficial Stripe Checkout (PCI-DSS Nivel 1)</div>
            <div>Al continuar serás redirigido a la página cifrada de <strong>Stripe</strong> para ingresar tu tarjeta real con soporte 3D Secure bancario. Al confirmarse tu pago recibirás automáticamente tu <strong>Kit de Bienvenida (.pptx + Plantilla Excel)</strong> en tu correo.</div>
            <div style="margin-top:6px; font-size:0.74rem; color:#0369a1; font-weight:700;">${modeBadge}</div>
        </div>
    `;
}

async function handleStripePaymentSubmit(e) {
    if (e) e.preventDefault();
    const btn = document.getElementById('btnSubmitStripePay');
    const displayError = document.getElementById('stripeCardErrors');
    const email = (document.getElementById('stripeCardEmail')?.value || '').trim().toLowerCase();
    const agencyName = (document.getElementById('stripeCardAgency')?.value || '').trim() || 'Agencia Wedding Planner';
    const rawPhone = (document.getElementById('stripeCardPhone')?.value || '').trim();
    const cleanPhone = rawPhone.replace(/\D/g, '');

    if (!email || !email.includes('@')) {
        alert('Por favor ingresa tu correo electrónico válido para vincular tu suscripción y enviarte el Kit de Bienvenida.');
        return;
    }

    if (activeCheckoutPlan === 'single_wedding' && cleanPhone.length < 8) {
        alert('Por favor ingresa un número de teléfono celular / WhatsApp válido para registrar tu Pase Boda Única.');
        return;
    }

    if (displayError) {
        displayError.innerText = '';
        displayError.style.display = 'none';
    }

    const plan = STRIPE_CONFIG.PLANS[activeCheckoutPlan] || STRIPE_CONFIG.PLANS.intermediate;
    const regPassword = sessionStorage.getItem('antigravity_reg_password') || '';
    const regPlanner = sessionStorage.getItem('antigravity_reg_planner') || agencyName;

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>🔒 Generando sesión segura en Stripe...</span>';
    }

    try {
        const res = await fetch('/api/create-checkout-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                planKey: activeCheckoutPlan,
                email,
                agencyName,
                plannerName: regPlanner,
                phone: rawPhone,
                password: regPassword
            })
        });

        const data = await res.json();
        if (!res.ok || !data.ok || !data.checkoutUrl) {
            throw new Error(data.error || 'No se pudo iniciar la sesión de pago en Stripe.');
        }

        // Redirigir a Stripe Checkout oficial en vivo
        window.location.href = data.checkoutUrl;
    } catch (err) {
        console.error('Stripe Checkout error:', err);
        if (displayError) {
            displayError.innerText = `❌ ${err.message || 'No fue posible conectar con Stripe.'}`;
            displayError.style.display = 'block';
        }
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<span>Continuar a Pago Seguro Stripe ($${plan.amount.toLocaleString('es-MX')} MXN)</span>`;
        }
    }
}

async function checkStripeCheckoutReturnUrl() {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('stripe_checkout');
    const sessionId = params.get('session_id');

    if (!status) return;

    // Limpiar parámetros de la URL sin recargar la página
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, document.title, cleanUrl);

    if (status === 'cancelled') {
        if (typeof showToast === 'function') {
            showToast('ℹ️ El proceso de pago en Stripe fue cancelado. No se realizó ningún cargo.');
        }
        return;
    }

    if (status === 'success' && sessionId) {
        if (typeof showToast === 'function') {
            showToast('⏳ Verificando tu pago con Stripe y activando tu cuenta...');
        }

        try {
            const res = await fetch(`/api/create-checkout-session?session_id=${encodeURIComponent(sessionId)}`);
            const data = await res.json();
            if (!res.ok || !data.ok) {
                throw new Error(data.error || 'Aún estamos confirmando tu pago.');
            }

            if (window.PASEBODA_CLOUD) {
                window.PASEBODA_CLOUD.setToken(data.token);
                window.PASEBODA_CLOUD.applyHydratedPayload(data);
            }

            const client = data.client || {};
            sessionStorage.removeItem('antigravity_demo_mode');
            sessionStorage.removeItem('antigravity_is_demo_trial');
            sessionStorage.removeItem('antigravity_is_trial');
            sessionStorage.removeItem('antigravity_is_trial_expired');
            sessionStorage.setItem('antigravity_wedding_session', 'authenticated');
            sessionStorage.setItem('antigravity_logged_user', client.email || '');
            sessionStorage.setItem('antigravity_user_email', client.email || '');
            sessionStorage.setItem('antigravity_user_role', 'planner');
            sessionStorage.setItem('antigravity_agency_name', client.agencyName || '');
            sessionStorage.setItem('antigravity_last_activity', Date.now().toString());

            if (client.planTier) {
                localStorage.setItem('wedding_subscription_tier', client.planTier);
                localStorage.setItem('wedding_subscription_status', 'active');
            }

            const demoBanner = document.getElementById('demoFloatingBanner');
            if (demoBanner) demoBanner.style.display = 'none';

            if (typeof hideAuthOverlays === 'function') hideAuthOverlays();
            if (typeof applyRoleVisibility === 'function') applyRoleVisibility();
            if (typeof populateWeddingSelectorForUser === 'function') populateWeddingSelectorForUser();
            if (typeof renderSettingsTab === 'function') renderSettingsTab();

            openPaymentSuccessModal(
                client.agencyName || 'Tu Agencia',
                data.planName || 'Plan PaseBoda',
                data.amount || 0,
                data.folio || sessionId,
                data.nextDueDate || ''
            );
        } catch (err) {
            console.error('Error verificando retorno de Stripe:', err);
            alert(`Tu pago está siendo procesado por Stripe (${err.message}). Inicia sesión en unos segundos.`);
        }
    }
}

function openPaymentSuccessModal(agencyName, planName, amount, folio, nextDueDate) {
    const modal = document.getElementById('modalStripeSuccess');
    if (!modal) return;

    const fEl = document.getElementById('successFolioText');
    const pEl = document.getElementById('successPlanText');
    const aEl = document.getElementById('successAmountText');
    const vEl = document.getElementById('successValidUntilText');

    if (fEl) fEl.innerText = folio;
    if (pEl) pEl.innerText = planName;
    if (aEl) aEl.innerText = `$${Number(amount || 0).toLocaleString('es-MX')} MXN`;
    if (vEl) vEl.innerText = nextDueDate;

    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.pointerEvents = 'auto';
    modal.style.zIndex = '999999';

    if (typeof showToast === 'function') {
        showToast(`🎉 ¡Pago aprobado! Enviamos tu Kit de Bienvenida a tu correo.`);
    }
}

function closePaymentSuccessModal() {
    const modal = document.getElementById('modalStripeSuccess');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
    }

    if (typeof hideAuthOverlays === 'function') hideAuthOverlays();
    if (typeof applyRoleVisibility === 'function') applyRoleVisibility();
    if (typeof setRole === 'function') setRole('planner');
    if (typeof renderSettingsTab === 'function') renderSettingsTab();
    if (typeof populateWeddingSelectorForUser === 'function') populateWeddingSelectorForUser();
    if (typeof showTab === 'function') showTab('dashboard');
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(initStripeBilling, 250);
});
