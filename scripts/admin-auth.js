// ==========================================================================
// PASEBODA & ANTIGRAVITY SECURITY: LOGIN, ROLES & 25-MIN AUTO-LOCK ENGINE
// ==========================================================================

const AUTH_CONFIG = {
    DEVELOPER_EMAIL: 'antigravitywebstudio@hotmail.com',
    TIMEOUT_MS: 25 * 60 * 1000, // 25 minutos ergonómicos para Wedding Planners
    SESSION_KEY: 'antigravity_wedding_session',
    USER_KEY: 'antigravity_logged_user',
    ROLE_KEY: 'antigravity_user_role', // 'developer' | 'planner' | 'couple'
    LAST_ACTIVITY_KEY: 'antigravity_last_activity'
};

let inactivityTimer = null;
let isSessionLocked = false;
let clientPendingReset = null;

// Initialize Auth on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
    // Purge test wedding data for gzzwicho2101@gmail.com once to guarantee 100% clean slate from scratch
    if (!localStorage.getItem('wp_cleaned_scratch_gzzwicho2101')) {
        try {
            const targetEmail = 'gzzwicho2101@gmail.com';
            localStorage.removeItem(`wp_weddings_by_planner_${targetEmail}`);
            const clientsRaw = localStorage.getItem('antigravity_clients_db');
            if (clientsRaw) {
                let clients = JSON.parse(clientsRaw);
                clients = clients.filter(c => c.email.toLowerCase() !== targetEmail);
                localStorage.setItem('antigravity_clients_db', JSON.stringify(clients));
            }
            localStorage.setItem('wp_cleaned_scratch_gzzwicho2101', 'true');
        } catch(e) {
            console.warn('Cleanup notice:', e);
        }
    }

    initAuthSystem();
    setupActivityListeners();
});

function initAuthSystem() {
    // Si el usuario llega por enlace de invitado (ej: ?guest=g4 o ?portal=g4)
    const urlParams = new URLSearchParams(window.location.search);
    const guestParam = urlParams.get('guest') || urlParams.get('portal');
    if (guestParam) {
        document.body.classList.add('guest-portal-standalone-mode');
        hideAuthOverlays();
        sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
        sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'guest');
        setTimeout(() => {
            if (typeof openGuestPaymentPortalModal === 'function') {
                openGuestPaymentPortalModal(guestParam);
            }
        }, 200);
        return;
    }

    const isAuth = sessionStorage.getItem(AUTH_CONFIG.SESSION_KEY);
    const lastActive = parseInt(sessionStorage.getItem(AUTH_CONFIG.LAST_ACTIVITY_KEY) || '0', 10);
    const now = Date.now();

    if (!isAuth || isAuth !== 'authenticated') {
        showFullLoginGatekeeper();
    } else if (lastActive && (now - lastActive > AUTH_CONFIG.TIMEOUT_MS)) {
        lockSessionByInactivity();
    } else {
        hideAuthOverlays();
        applyRoleVisibility();
        const savedRole = sessionStorage.getItem(AUTH_CONFIG.ROLE_KEY);
        if (savedRole === 'couple' && typeof setRole === 'function') {
            setRole('couple');
        }
        if (typeof populateWeddingSelectorForUser === 'function') {
            populateWeddingSelectorForUser();
        }
        if (window.PASEBODA_CLOUD && typeof window.PASEBODA_CLOUD.hydrateFromServer === 'function') {
            window.PASEBODA_CLOUD.hydrateFromServer();
        }
        resetInactivityTimer();
    }
}

function setupActivityListeners() {
    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    
    activityEvents.forEach(evt => {
        window.addEventListener(evt, () => {
            if (!isSessionLocked && sessionStorage.getItem(AUTH_CONFIG.SESSION_KEY) === 'authenticated') {
                sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());
                resetInactivityTimer();
            }
        }, { passive: true });
    });
}

function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    
    inactivityTimer = setTimeout(() => {
        if (sessionStorage.getItem(AUTH_CONFIG.SESSION_KEY) === 'authenticated') {
            lockSessionByInactivity();
        }
    }, AUTH_CONFIG.TIMEOUT_MS);
}

function lockSessionByInactivity() {
    isSessionLocked = true;
    document.body.classList.add('auth-locked');
    const lockOverlay = document.getElementById('sessionLockOverlay');
    if (lockOverlay) {
        lockOverlay.style.display = 'flex';
        const activeUser = sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || AUTH_CONFIG.DEVELOPER_EMAIL;
        const lockUserDisplay = document.getElementById('lockUserDisplay');
        if (lockUserDisplay) lockUserDisplay.value = activeUser;

        const pinInput = document.getElementById('lockPinInput');
        if (pinInput) {
            pinInput.value = '';
            if (window.innerWidth > 900) {
                setTimeout(() => pinInput.focus(), 150);
            }
        }
        const errorMsg = document.getElementById('lockErrorMsg');
        if (errorMsg) errorMsg.style.display = 'none';
    }
}

function showFullLoginGatekeeper() {
    isSessionLocked = true;
    document.body.classList.add('auth-locked');
    const loginOverlay = document.getElementById('loginGatekeeperOverlay');
    if (loginOverlay) {
        loginOverlay.style.display = 'flex';
        switchAuthView('login');
        
        const userInput = document.getElementById('loginUserInput');
        if (userInput && !userInput.value) {
            userInput.value = sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || '';
        }
        const pinInput = document.getElementById('loginPinInput');
        if (pinInput) {
            pinInput.value = '';
            // Evitar auto-focus en móviles para que el teclado virtual no redimensione la ventana causando parpadeo
            if (window.innerWidth > 900) {
                setTimeout(() => pinInput.focus(), 150);
            }
        }
        const errorMsg = document.getElementById('loginErrorMsg');
        if (errorMsg) errorMsg.style.display = 'none';
    }
}

function hideAuthOverlays() {
    isSessionLocked = false;
    document.body.classList.remove('auth-locked');
    const loginOverlay = document.getElementById('loginGatekeeperOverlay');
    if (loginOverlay) loginOverlay.style.display = 'none';
    
    const lockOverlay = document.getElementById('sessionLockOverlay');
    if (lockOverlay) lockOverlay.style.display = 'none';
}

function togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        if (btnEl) {
            btnEl.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;
            btnEl.setAttribute('title', 'Ocultar contraseña');
        }
    } else {
        input.type = 'password';
        if (btnEl) {
            btnEl.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
            btnEl.setAttribute('title', 'Mostrar contraseña');
        }
    }
}

function switchAuthView(viewName) {
    const viewLogin = document.getElementById('authViewLogin');
    const viewForgot = document.getElementById('authViewForgot');
    const viewForgotVerify = document.getElementById('authViewForgotVerify');
    const viewForgotSuccess = document.getElementById('authViewForgotSuccess');
    const viewRegister = document.getElementById('authViewRegister');
    
    if (viewLogin) viewLogin.style.display = viewName === 'login' ? 'block' : 'none';
    if (viewForgot) viewForgot.style.display = viewName === 'forgot' ? 'block' : 'none';
    if (viewForgotVerify) viewForgotVerify.style.display = viewName === 'forgotVerify' ? 'block' : 'none';
    if (viewForgotSuccess) viewForgotSuccess.style.display = viewName === 'forgotSuccess' ? 'block' : 'none';
    if (viewRegister) viewRegister.style.display = viewName === 'register' ? 'block' : 'none';
}

function applyRoleVisibility() {
    const isDemo = sessionStorage.getItem('antigravity_demo_mode') === 'true' || 
                   sessionStorage.getItem('antigravity_is_demo_trial') === 'true' || 
                   sessionStorage.getItem('antigravity_role') === 'demo_planner';

    const role = sessionStorage.getItem(AUTH_CONFIG.ROLE_KEY);
    const userEmail = (sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || sessionStorage.getItem('antigravity_user_email') || '').toLowerCase();
    
    // Regla de Oro: Solo tú (Luis) con tu correo oficial y contraseña puedes ver Master Dev.
    const isDev = !isDemo && (role === 'developer') && (userEmail === AUTH_CONFIG.DEVELOPER_EMAIL.toLowerCase());

    // Strictly show/hide Developer Master Panel in sidebar
    const devMenuItems = document.querySelectorAll('.dev-only');
    devMenuItems.forEach(el => {
        el.style.display = isDev ? 'flex' : 'none';
    });

    const btnDevPill = document.getElementById('btnRoleDeveloper');
    if (btnDevPill) {
        btnDevPill.style.display = isDev ? 'inline-block' : 'none';
        btnDevPill.classList.toggle('active', isDev);
        if (isDev) {
            btnDevPill.style.background = '#d97706';
            btnDevPill.style.color = '#ffffff';
        }
    }

    // Update brand badge if dev
    const brandBadge = document.querySelector('.brand-badge');
    if (brandBadge) {
        brandBadge.innerText = isDev ? 'Developer Master' : (role === 'couple' ? 'Portal de Novios' : 'Planner Portal');
        brandBadge.style.background = isDev ? 'rgba(217, 119, 6, 0.25)' : (role === 'couple' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(16, 185, 129, 0.2)');
        brandBadge.style.color = isDev ? '#fbbf24' : (role === 'couple' ? '#818cf8' : '#34d399');
    }

    // Ocultar selector de roles a los novios para evitar cambios accidentales a vista Wedding Planner
    const roleSwitch = document.querySelector('.role-switch-container');
    if (roleSwitch) {
        roleSwitch.style.display = (role === 'couple') ? 'none' : 'block';
    }

    // 🔒 Interceptor de Periodo de Prueba de 1 Mes (30 Días)
    if (!isDev && typeof isAccountTrialExpired === 'function' && isAccountTrialExpired()) {
        if (typeof showTrialExpiredFreezeModal === 'function') {
            showTrialExpiredFreezeModal();
        }
        return;
    } else if (!isDev && typeof isAccountInTrial === 'function' && isAccountInTrial()) {
        const demoBanner = document.getElementById('demoFloatingBanner');
        if (demoBanner) {
            demoBanner.style.display = 'flex';
            const daysLeft = typeof getTrialDaysRemaining === 'function' ? getTrialDaysRemaining() : 30;
            const demoText = document.getElementById('demoBannerText');
            if (demoText) {
                demoText.innerHTML = `<strong>⏳ PRUEBA DE 1 MES (30 DÍAS):</strong> Te restan <strong>${daysLeft} días</strong> de prueba. Explora mesas 2D, bitácoras y muestra de reportes. <a href="javascript:void(0)" onclick="showTab('settings')" style="color:#fbbf24; text-decoration:underline; font-weight:800; margin-left:6px;">💳 Activar Plan para Desbloquear WhatsApp Oficial y Descarga de Reportes en PDF</a>`;
            }
        }
    }
}

async function switchOrUnlockDeveloper() {
    const role = sessionStorage.getItem(AUTH_CONFIG.ROLE_KEY);
    if (role === 'developer') {
        if (typeof showTab === 'function') showTab('dev-clients');
        return;
    }

    const entered = prompt('🔐 Consola Master Developer — Ingresa tu PIN de Desarrollador:');
    if (entered === null || !entered.trim()) return;

    try {
        const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'unlock_dev', pin: entered.trim() })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
            alert('❌ PIN incorrecto. El acceso a la consola de cobranza requiere autorización Master en servidor.');
            return;
        }

        if (window.PASEBODA_CLOUD) {
            window.PASEBODA_CLOUD.setToken(data.token);
            window.PASEBODA_CLOUD.applyHydratedPayload(data);
        }

        sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
        sessionStorage.setItem(AUTH_CONFIG.USER_KEY, data.email || AUTH_CONFIG.DEVELOPER_EMAIL);
        sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'developer');
        sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());

        applyRoleVisibility();
        if (typeof showTab === 'function') showTab('dev-clients');
        if (typeof renderClientsDashboard === 'function') renderClientsDashboard();
        if (typeof showToast === 'function') {
            showToast('👑 Bienvenido Luis • Consola Master Developer Habilitada');
        }
    } catch (err) {
        alert('⚠️ Error de conexión al validar autorización en el servidor.');
    }
}

async function submitFullLogin(e) {
    if (e) e.preventDefault();
    const userInput = (document.getElementById('loginUserInput')?.value || '').trim().toLowerCase();
    const pinInput = (document.getElementById('loginPinInput')?.value || '').trim();
    const errorMsg = document.getElementById('loginErrorMsg');
    const successMsg = document.getElementById('loginSuccessMsg');
    const submitBtn = document.querySelector('#authViewLogin button[type="submit"]');

    if (successMsg) successMsg.style.display = 'none';
    if (errorMsg) errorMsg.style.display = 'none';

    if (!userInput || !pinInput) {
        showLoginError('⚠️ Ingresa tu correo/usuario y contraseña.');
        return;
    }

    const prevBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>🔐 Validando acceso seguro...</span>';
    }

    try {
        const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', user: userInput, password: pinInput })
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
            showLoginError(data.error || '❌ Credenciales incorrectas.');
            return;
        }

        if (window.PASEBODA_CLOUD) {
            window.PASEBODA_CLOUD.setToken(data.token);
            window.PASEBODA_CLOUD.applyHydratedPayload(data);
        }

        // 1. MASTER DEVELOPER
        if (data.role === 'developer') {
            sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
            sessionStorage.setItem(AUTH_CONFIG.USER_KEY, data.email || AUTH_CONFIG.DEVELOPER_EMAIL);
            sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'developer');
            sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());
            sessionStorage.removeItem('antigravity_demo_mode');
            sessionStorage.removeItem('antigravity_is_demo_trial');
            sessionStorage.removeItem('antigravity_is_trial');

            hideAuthOverlays();
            applyRoleVisibility();
            if (typeof populateWeddingSelectorForUser === 'function') populateWeddingSelectorForUser();
            if (typeof renderClientsDashboard === 'function') renderClientsDashboard();
            resetInactivityTimer();
            if (typeof showToast === 'function') {
                showToast('👑 Bienvenido Luis • Sesión Master Developer Iniciada');
            }
            return;
        }

        // 2. COUPLE PORTAL
        if (data.role === 'couple') {
            sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
            sessionStorage.setItem(AUTH_CONFIG.USER_KEY, userInput);
            sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'couple');
            sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());

            if (data.weddingId && typeof switchWedding === 'function') {
                switchWedding(data.weddingId);
            }
            if (typeof setRole === 'function') {
                setRole('couple');
            }
            hideAuthOverlays();
            applyRoleVisibility();
            resetInactivityTimer();
            const coupleLabel = (data.wedding && data.wedding.couple) || data.couple || 'Pareja';
            if (typeof showToast === 'function') {
                showToast(`👰🤵 ¡Bienvenidos ${coupleLabel}! Panel de novios activo.`);
            }
            return;
        }

        // 3. WEDDING PLANNER
        const client = data.client || {};
        if (client.isSuspended) {
            if (client.paymentStatus === 'trial_expired' || client.isTrialExpired) {
                sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
                sessionStorage.setItem(AUTH_CONFIG.USER_KEY, client.email);
                sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'planner');
                sessionStorage.setItem('antigravity_user_email', client.email);
                sessionStorage.setItem('antigravity_agency_name', client.agencyName || '');
                sessionStorage.setItem('antigravity_planner_name', client.plannerName || client.agencyName || '');
                sessionStorage.setItem('antigravity_is_trial_expired', 'true');
                sessionStorage.setItem('antigravity_is_trial', 'true');
                hideAuthOverlays();
                showTrialExpiredFreezeModal(client.agencyName, client.trialEndMs);
                return;
            }
            showLoginError(`🚫 <strong>Acceso Bloqueado Automáticamente</strong><br>El acceso a PaseBoda para <strong>${client.agencyName}</strong> se encuentra suspendido tras el corte (${client.nextDueDate || ''}).<br><br>💳 Activa o renueva tu suscripción con Stripe o contacta a soporte al <strong><a href="https://wa.me/528122199352" target="_blank" style="color:#25d366; text-decoration:underline;">81 2219 9352</a></strong>.`);
            return;
        }

        sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
        sessionStorage.setItem(AUTH_CONFIG.USER_KEY, client.email);
        sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'planner');
        sessionStorage.setItem('antigravity_user_email', client.email);
        sessionStorage.setItem('antigravity_agency_name', client.agencyName || '');
        sessionStorage.setItem('antigravity_planner_name', client.plannerName || client.agencyName || '');
        sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());

        const isTrialStatus = client.paymentStatus === 'trial_30_days' || client.paymentStatus === 'trial_15_days' || client.paymentStatus === 'demo_trial' || client.planTier === 'trial_30_days' || !client.planTier;
        if (isTrialStatus) {
            sessionStorage.setItem('antigravity_demo_mode', 'false');
            sessionStorage.setItem('antigravity_is_demo_trial', 'true');
            sessionStorage.setItem('antigravity_is_trial', 'true');
            sessionStorage.setItem('antigravity_trial_type', 'trial_30_days');
            const endMs = client.trialEndMs || (Date.now() + 30 * 24 * 60 * 60 * 1000);
            sessionStorage.setItem('antigravity_trial_end_ms', endMs.toString());
            localStorage.setItem('wedding_subscription_tier', 'trial_30_days');
            localStorage.setItem('paseboda_client_trial_end_' + client.email.toLowerCase(), endMs.toString());
            const demoBanner = document.getElementById('demoFloatingBanner');
            if (demoBanner) demoBanner.style.display = 'flex';
            const demoText = document.getElementById('demoBannerText');
            if (demoText) {
                const daysLeft = typeof getTrialDaysRemaining === 'function' ? getTrialDaysRemaining() : 30;
                demoText.innerHTML = `<strong>⏳ PRUEBA DE 1 MES DE ${(client.agencyName || '').toUpperCase()}:</strong> Te restan <strong>${daysLeft} días</strong> de prueba. Mesas 2D, bitácoras y muestra de reportes. <a href="javascript:void(0)" onclick="showTab('settings')" style="color:#fbbf24; text-decoration:underline; font-weight:800; margin-left:6px;">💳 Activar Plan para Desbloquear WhatsApp Oficial y Descarga de Reportes en PDF</a>`;
            }
        } else {
            sessionStorage.removeItem('antigravity_demo_mode');
            sessionStorage.removeItem('antigravity_is_demo_trial');
            sessionStorage.removeItem('antigravity_is_trial');
            localStorage.setItem('wedding_subscription_tier', client.planTier);
            const demoBanner = document.getElementById('demoFloatingBanner');
            if (demoBanner) demoBanner.style.display = 'none';
        }

        hideAuthOverlays();
        applyRoleVisibility();
        if (typeof populateWeddingSelectorForUser === 'function') {
            populateWeddingSelectorForUser();
        }
        if (typeof setRole === 'function') setRole('planner');
        resetInactivityTimer();

        if (typeof showToast === 'function') {
            showToast(`✨ Bienvenida ${client.plannerName || client.agencyName} • Sesión sincronizada en la nube.`);
        }
    } catch (err) {
        console.error('Login error:', err);
        showLoginError('⚠️ No fue posible conectar con el servidor de autenticación. Intenta nuevamente.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = prevBtnHtml;
        }
    }
}

function showLoginError(htmlMessage) {
    const errorMsg = document.getElementById('loginErrorMsg');
    if (errorMsg) {
        errorMsg.innerHTML = htmlMessage;
        errorMsg.style.display = 'block';
    }
    const pinField = document.getElementById('loginPinInput');
    if (pinField) {
        pinField.classList.add('input-auth-error');
        setTimeout(() => pinField.classList.remove('input-auth-error'), 800);
    }
}

// ==========================================================================
// FORGOT PASSWORD / CREATE PERMANENT PASSWORD FLOW
// ==========================================================================

async function submitForgotPassword(e) {
    if (e) e.preventDefault();
    const emailInput = (document.getElementById('forgotEmailInput')?.value || '').trim().toLowerCase();
    const btnSubmit = document.querySelector('#authViewForgot button[type="submit"]');

    if (!emailInput || !emailInput.includes('@')) {
        alert('Por favor ingresa un correo electrónico válido.');
        return;
    }

    const origBtnContent = btnSubmit ? btnSubmit.innerHTML : '';
    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<span>⏳ Generando y enviando correo de seguridad...</span>';
    }

    try {
        const resp = await fetch('/api/recover-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: emailInput })
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
            alert(data.error || 'No se encontró una cuenta asociada a este correo.');
            return;
        }

        switchAuthView('login');
        const loginUserInput = document.getElementById('loginUserInput');
        if (loginUserInput) loginUserInput.value = emailInput;

        const loginPinInput = document.getElementById('loginPinInput');
        if (loginPinInput) {
            loginPinInput.value = '';
            setTimeout(() => loginPinInput.focus(), 300);
        }

        const loginSuccessMsg = document.getElementById('loginSuccessMsg');
        if (loginSuccessMsg) {
            loginSuccessMsg.innerHTML = `
                <div style="display:flex; align-items:flex-start; gap:12px;">
                    <div style="flex:1;">
                        <strong style="font-size:0.86rem; color:#34d399; display:block; margin-bottom:3px;">
                            ✓ Clave temporal enviada a tu correo
                        </strong>
                        <span style="font-size:0.78rem; color:#cbd5e1; display:block; line-height:1.45;">
                            Hemos enviado una nueva clave de acceso segura a <strong>${emailInput}</strong>. Revisa tu bandeja de entrada o spam.
                        </span>
                    </div>
                </div>
            `;
            loginSuccessMsg.style.display = 'block';
        }

        const loginErrorMsg = document.getElementById('loginErrorMsg');
        if (loginErrorMsg) loginErrorMsg.style.display = 'none';
        if (typeof showToast === 'function') {
            showToast(`Instrucciones enviadas a ${emailInput}`);
        }
    } catch (error) {
        console.error('Error recovering password:', error);
        alert('Hubo un inconveniente al procesar tu solicitud. Intenta de nuevo.');
    } finally {
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = origBtnContent;
        }
    }
}

function openResetPasswordView() {
    if (!clientPendingReset) {
        switchAuthView('forgot');
        return;
    }
    const nameEl = document.getElementById('resetVerifyClientName');
    if (nameEl) nameEl.innerText = clientPendingReset.agencyName || 'tu cuenta';
    const emailEl = document.getElementById('resetVerifyClientEmail');
    if (emailEl) emailEl.innerText = clientPendingReset.email;

    const errorEl = document.getElementById('resetVerifyError');
    if (errorEl) errorEl.style.display = 'none';

    const newPassInput = document.getElementById('resetNewPassInput');
    if (newPassInput) newPassInput.value = '';
    const confirmPassInput = document.getElementById('resetConfirmPassInput');
    if (confirmPassInput) confirmPassInput.value = '';

    switchAuthView('forgotVerify');
}

function submitSetPermanentPassword(e) {
    if (e) e.preventDefault();
    if (!clientPendingReset) return;

    const newPass = document.getElementById('resetNewPassInput').value.trim();
    const confirmPass = document.getElementById('resetConfirmPassInput').value.trim();
    const errorEl = document.getElementById('resetVerifyError');

    if (newPass.length < 4) {
        if (errorEl) {
            errorEl.innerText = '❌ La nueva contraseña debe tener al menos 4 caracteres.';
            errorEl.style.display = 'block';
        }
        return;
    }

    if (newPass !== confirmPass) {
        if (errorEl) {
            errorEl.innerText = '❌ Las nuevas contraseñas no coinciden. Verifícalas.';
            errorEl.style.display = 'block';
        }
        return;
    }

    // Save permanent password to DB
    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const client = clients.find(c => c.id === clientPendingReset.id || c.email.toLowerCase() === clientPendingReset.email.toLowerCase());
    if (client) {
        client.hasPermanentPassword = true;
        client.permanentPassword = newPass;
        client.tempPassword = newPass;
        client.tempPassUsesLeft = 999;
        if (typeof saveClientsDatabase === 'function') {
            saveClientsDatabase(clients);
        }
    }

    // Auto log in with permanent password
    sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
    sessionStorage.setItem(AUTH_CONFIG.USER_KEY, clientPendingReset.email);
    sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'planner');
    sessionStorage.setItem('antigravity_user_email', clientPendingReset.email);
    sessionStorage.setItem('antigravity_agency_name', clientPendingReset.agencyName || '');
    sessionStorage.setItem('antigravity_planner_name', clientPendingReset.plannerName || clientPendingReset.agencyName || '');
    sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());

    hideAuthOverlays();
    applyRoleVisibility();
    if (typeof populateWeddingSelectorForUser === 'function') {
        populateWeddingSelectorForUser();
    }
    resetInactivityTimer();

    if (typeof showToast === 'function') {
        showToast(`🎉 ¡Contraseña actualizada con éxito! Has ingresado a PaseBoda.`);
    }
}

function applyAutoRecoveredPin() {
    const recoveredCode = document.getElementById('devRecoveryCodeDisplay')?.innerText.trim() || '';
    const pinInput = document.getElementById('loginPinInput');
    if (pinInput) {
        pinInput.value = recoveredCode;
    }
    const userInput = document.getElementById('loginUserInput');
    if (userInput) {
        if (clientPendingReset && clientPendingReset.email) {
            userInput.value = clientPendingReset.email;
        } else {
            userInput.value = AUTH_CONFIG.DEVELOPER_EMAIL;
        }
    }
    switchAuthView('login');
    submitFullLogin();
}

// ==========================================================================
// WEDDING PLANNER ONBOARDING & REGISTRATION FLOW
// ==========================================================================
// REGISTRO DE WEDDING PLANNERS & CONTROL DE PRUEBA DE 15 DÍAS
// ANTI-ABUSO: FILTRO ANTI-TEMPMAIL, WHATSAPP ÚNICO Y RATE LIMIT
// ==========================================================================

const DISPOSABLE_EMAIL_DOMAINS = [
    'tempmail.com', 'temp-mail.org', 'yopmail.com', 'mailinator.com', 
    'guerrillamail.com', '10minutemail.com', 'trashmail.com', 'sharklasers.com', 
    'throwawaymail.com', 'dispostable.com', 'fakeinbox.com', 'burnermail.io',
    'getnada.com', 'mohmal.com', 'crazymailing.com', 'dropmail.me'
];

async function submitPlannerRegistration(e) {
    if (e) e.preventDefault();
    const agency = document.getElementById('regAgencyName').value.trim();
    const planner = document.getElementById('regPlannerName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const countryCode = document.getElementById('regCountryCode')?.value || '+52';
    const phoneNum = document.getElementById('regPhoneNum')?.value.trim() || '';
    const fullPhone = `${countryCode} ${phoneNum}`.trim();
    const password = document.getElementById('regPassword').value.trim();

    if (!agency || !planner || !email || !password) {
        alert('Por favor completa todos los campos requeridos para crear tu cuenta.');
        return;
    }

    // 1. Candado Anti-TempMail: Bloquear correos temporales o desechables
    const emailDomain = email.split('@')[1] || '';
    if (DISPOSABLE_EMAIL_DOMAINS.includes(emailDomain.toLowerCase())) {
        alert('⚠️ Por favor utiliza un correo corporativo o personal legítimo (Gmail, Outlook, Hotmail, etc.). No se admiten correos temporales ni desechables.');
        return;
    }

    // 2. Candado de WhatsApp Único: 1 solo periodo de prueba por número celular
    const cleanPhone = (phoneNum || '').replace(/\D/g, '');
    if (cleanPhone.length < 10) {
        alert('Por favor ingresa un número de WhatsApp válido de al menos 10 dígitos.');
        return;
    }
    const last10Input = cleanPhone.slice(-10);

    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const duplicatePhone = clients.find(c => {
        const cp = (c.phone || '').replace(/\D/g, '');
        const last10C = cp.slice(-10);
        return last10C && last10Input && last10C.length === 10 && last10C === last10Input;
    });

    if (duplicatePhone) {
        alert(`Este número de WhatsApp (${countryCode} ${phoneNum}) ya fue registrado anteriormente con la cuenta "${duplicatePhone.email}". Cada número celular cuenta con 1 solo periodo de prueba gratuita de 30 días. Por favor inicia sesión con tu cuenta original o activa tu plan.`);
        switchAuthView('login');
        return;
    }

    // 3. Rate Limit por navegador / IP: Máximo 3 registros al día para evitar scripts
    const todayStr = new Date().toISOString().split('T')[0];
    const attemptsKey = 'paseboda_signup_attempts_' + todayStr;
    const currentAttempts = Number(localStorage.getItem(attemptsKey) || 0);
    if (currentAttempts >= 3) {
        alert('Has alcanzado el límite de registros permitidos por hoy (máx 3). Si ya eres usuario, por favor inicia sesión.');
        return;
    }
    localStorage.setItem(attemptsKey, (currentAttempts + 1).toString());

    let existingClient = clients.find(c => c.email.toLowerCase() === email);
    if (existingClient) {
        alert(`Ya existe una cuenta con el correo "${email}". Si ya eres usuario registrado, inicia sesión con tu contraseña.`);
        switchAuthView('login');
        return;
    }

    // 4. Inicializar Periodo de Prueba de 1 Mes (30 Días Exactos)
    const nowMs = Date.now();
    const trialDurationMs = 30 * 24 * 60 * 60 * 1000; // 30 días en milisegundos
    const trialEndMs = nowMs + trialDurationMs;
    const trialEndDateStr = new Date(trialEndMs).toISOString();

    const newClient = {
        id: 'client_' + Date.now(),
        agencyName: agency,
        plannerName: planner,
        email: email,
        phone: fullPhone,
        planTier: 'trial_30_days', // En prueba de 1 mes
        maxWeddings: 2, // En prueba: bodas de exploración
        monthlyFee: 0,
        billingCycleDay: new Date().getDate(),
        lastPaymentDate: '',
        nextDueDate: new Date(trialEndMs).toISOString().split('T')[0],
        paymentStatus: 'trial_30_days',
        trialStartDate: new Date(nowMs).toISOString(),
        trialEndDate: trialEndDateStr,
        trialEndMs: trialEndMs,
        isSuspended: false,
        suspensionNotice: '',
        tempPassword: '',
        tempPassUsesLeft: 0,
        hasPermanentPassword: true,
        permanentPassword: '',
        createdAt: new Date().toISOString().split('T')[0],
        status: 'trial_30_days',
        canSendWhatsApp: false,
        canDownloadReports: false,
        canViewReports: true
    };

    try {
        const regRes = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'register_trial',
                agencyName: agency,
                plannerName: planner,
                email: email,
                phone: fullPhone,
                password: password
            })
        });
        const regData = await regRes.json();
        if (!regRes.ok || !regData.ok) {
            if (errorEl) {
                errorEl.innerText = '⚠️ ' + (regData.error || 'No se pudo registrar la prueba.');
                errorEl.style.display = 'block';
            }
            return;
        }
        if (window.PASEBODA_CLOUD) {
            window.PASEBODA_CLOUD.setToken(regData.token);
            window.PASEBODA_CLOUD.applyHydratedPayload(regData);
        }
    } catch (netErr) {
        console.warn('Offline trial fallback:', netErr);
    }

    // Iniciar sesión en modo prueba de 1 mes (30 días)
    sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
    sessionStorage.setItem(AUTH_CONFIG.USER_KEY, email);
    sessionStorage.setItem(AUTH_CONFIG.ROLE_KEY, 'planner');
    sessionStorage.setItem('antigravity_user_email', email);
    sessionStorage.setItem('antigravity_agency_name', agency);
    sessionStorage.setItem('antigravity_planner_name', planner);
    sessionStorage.setItem('antigravity_user_phone', fullPhone);
    sessionStorage.setItem('antigravity_demo_mode', 'false');
    sessionStorage.setItem('antigravity_is_demo_trial', 'true');
    sessionStorage.setItem('antigravity_is_trial', 'true');
    sessionStorage.setItem('antigravity_trial_type', 'trial_30_days');
    sessionStorage.setItem('antigravity_trial_end_ms', trialEndMs.toString());
    sessionStorage.setItem('antigravity_trial_end_date', trialEndDateStr);
    sessionStorage.removeItem('antigravity_is_trial_expired');
    sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());

    localStorage.setItem('paseboda_client_trial_end_' + email, trialEndMs.toString());
    localStorage.setItem('wedding_subscription_tier', 'trial_30_days');

    hideAuthOverlays();
    applyRoleVisibility();
    if (typeof populateWeddingSelectorForUser === 'function') {
        populateWeddingSelectorForUser();
    }
    if (typeof setRole === 'function') setRole('planner');
    resetInactivityTimer();

    // Actualizar banner de prueba con cuenta regresiva de 30 días
    const demoBanner = document.getElementById('demoFloatingBanner');
    if (demoBanner) demoBanner.style.display = 'flex';
    const demoText = document.getElementById('demoBannerText');
    if (demoText) {
        demoText.innerHTML = `<strong>⏳ PRUEBA DE 1 MES DE ${agency.toUpperCase()}:</strong> Te restan <strong>30 días</strong> de prueba. Mesas 2D, bitácoras y muestra de reportes activos. <a href="javascript:void(0)" onclick="showTab('settings')" style="color:#fbbf24; text-decoration:underline; font-weight:800; margin-left:6px;">Activa tu Plan para Desbloquear WhatsApp Oficial y Descarga de Reportes en PDF</a>`;
    }

    if (typeof showToast === 'function') {
        showToast(`✨ ¡Bienvenida ${planner}! Tu prueba de 1 mes (30 días) para ${agency} está activa.`);
    }

    if (typeof renderSettingsTab === 'function') {
        renderSettingsTab();
    }
}

async function submitUnlockSession(e) {
    if (e) e.preventDefault();
    const pinInput = (document.getElementById('lockPinInput')?.value || '').trim();
    const activeUser = sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || AUTH_CONFIG.DEVELOPER_EMAIL;
    const errorMsg = document.getElementById('lockErrorMsg');

    try {
        const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', user: activeUser, password: pinInput })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
            if (window.PASEBODA_CLOUD) {
                window.PASEBODA_CLOUD.setToken(data.token);
                window.PASEBODA_CLOUD.applyHydratedPayload(data);
            }
            sessionStorage.setItem(AUTH_CONFIG.SESSION_KEY, 'authenticated');
            sessionStorage.setItem(AUTH_CONFIG.LAST_ACTIVITY_KEY, Date.now().toString());
            hideAuthOverlays();
            resetInactivityTimer();
            if (typeof showToast === 'function') showToast('🔓 Sesión reanudada de forma segura.');
            return;
        }
    } catch (err) {
        console.warn('Error unlocking session:', err);
    }

    if (errorMsg) {
        errorMsg.innerText = '❌ Contraseña incorrecta para reanudar sesión.';
        errorMsg.style.display = 'block';
    }
    const pinField = document.getElementById('lockPinInput');
    if (pinField) {
        pinField.classList.add('input-auth-error');
        setTimeout(() => pinField.classList.remove('input-auth-error'), 800);
    }
}

function logoutManual() {
    if (confirm('¿Deseas cerrar tu sesión actual de PaseBoda?')) {
        try {
            localStorage.removeItem('antigravity_clients_db');
            if (window.PASEBODA_CLOUD) window.PASEBODA_CLOUD.setToken(null);
        } catch (e) {}
        sessionStorage.removeItem(AUTH_CONFIG.SESSION_KEY);
        sessionStorage.removeItem(AUTH_CONFIG.USER_KEY);
        sessionStorage.removeItem(AUTH_CONFIG.ROLE_KEY);
        sessionStorage.removeItem(AUTH_CONFIG.LAST_ACTIVITY_KEY);
        sessionStorage.removeItem('antigravity_user_email');
        sessionStorage.removeItem('antigravity_agency_name');
        sessionStorage.removeItem('antigravity_planner_name');
        sessionStorage.removeItem('antigravity_demo_mode');
        sessionStorage.removeItem('antigravity_is_demo_trial');
        localStorage.removeItem('wp_active_wedding_id');
        if (typeof populateWeddingSelectorForUser === 'function') {
            populateWeddingSelectorForUser();
        }
        showFullLoginGatekeeper();
        if (typeof showToast === 'function') {
            showToast('🔒 Sesión cerrada de forma segura.');
        }
    }
}

// ==========================================================================
// LEGAL & PRIVACY MODAL CONTROLLERS (LFPDPPP & PCI-DSS)
// ==========================================================================

function openLegalTermsModal() {
    const modal = document.getElementById('modalLegalTermsPrivacy');
    if (!modal) return;
    switchLegalTab('terms');
    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.pointerEvents = 'auto';
    modal.style.zIndex = '999999';
}

function openLegalPrivacyModal() {
    const modal = document.getElementById('modalLegalTermsPrivacy');
    if (!modal) return;
    switchLegalTab('privacy');
    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.opacity = '1';
    modal.style.pointerEvents = 'auto';
    modal.style.zIndex = '999999';
}

function closeLegalModal() {
    const modal = document.getElementById('modalLegalTermsPrivacy');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
        modal.style.opacity = '0';
        modal.style.pointerEvents = 'none';
    }
}

function switchLegalTab(tab) {
    const btnTerms = document.getElementById('btnTabTerms');
    const btnPrivacy = document.getElementById('btnTabPrivacy');
    const contentTerms = document.getElementById('legalContentTerms');
    const contentPrivacy = document.getElementById('legalContentPrivacy');
    const modalTitle = document.getElementById('legalModalTitle');

    if (tab === 'terms') {
        if (btnTerms) btnTerms.classList.add('active');
        if (btnPrivacy) btnPrivacy.classList.remove('active');
        if (contentTerms) contentTerms.style.display = 'block';
        if (contentPrivacy) contentPrivacy.style.display = 'none';
        if (modalTitle) modalTitle.innerText = 'Términos y Condiciones de Servicio';
    } else {
        if (btnTerms) btnTerms.classList.remove('active');
        if (btnPrivacy) btnPrivacy.classList.add('active');
        if (contentTerms) contentTerms.style.display = 'none';
        if (contentPrivacy) contentPrivacy.style.display = 'block';
        if (modalTitle) modalTitle.innerText = 'Aviso de Privacidad Integral (LFPDPPP)';
    }
}

// ==========================================================================
// CONTROL DE ACCESO, PERIODO DE PRUEBA DE 1 MES (30 DÍAS) & PAYWALL INTERCEPTOR
// ==========================================================================

function isAccountInTrial() {
    const role = sessionStorage.getItem(AUTH_CONFIG.ROLE_KEY);
    const email = (sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || '').toLowerCase();
    if (role === 'developer' && email === AUTH_CONFIG.DEVELOPER_EMAIL.toLowerCase()) {
        return false;
    }
    const tier = localStorage.getItem('wedding_subscription_tier');
    if (tier && tier !== 'demo_trial' && tier !== 'trial_15_days' && tier !== 'trial_30_days' && tier !== 'null') {
        return false;
    }
    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const client = clients.find(c => c.email.toLowerCase() === email);
    if (client && client.paymentStatus === 'paid' && client.planTier && client.planTier !== 'trial_30_days') {
        return false;
    }
    return true;
}

function isAccountTrialExpired() {
    if (!isAccountInTrial()) return false;
    const email = (sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || '').toLowerCase();
    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const client = clients.find(c => c.email.toLowerCase() === email);
    const now = Date.now();

    if (client) {
        let endMs = client.trialEndMs;
        if (!endMs && client.trialEndDate) {
            endMs = new Date(client.trialEndDate).getTime();
        }
        if (!endMs && client.createdAt) {
            endMs = new Date(client.createdAt).getTime() + (30 * 24 * 60 * 60 * 1000);
        }
        if (endMs && now > endMs) return true;
        if (client.paymentStatus === 'trial_expired') return true;
    }

    const sessionEnd = Number(sessionStorage.getItem('antigravity_trial_end_ms') || 0);
    if (sessionEnd && now > sessionEnd) return true;

    const localEnd = Number(localStorage.getItem('paseboda_client_trial_end_' + email) || 0);
    if (localEnd && now > localEnd) return true;

    return false;
}

function getTrialDaysRemaining() {
    if (!isAccountInTrial()) return 0;
    const email = (sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || '').toLowerCase();
    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const client = clients.find(c => c.email.toLowerCase() === email);
    const now = Date.now();
    let endMs = client ? (client.trialEndMs || (client.trialEndDate ? new Date(client.trialEndDate).getTime() : 0)) : 0;
    if (!endMs) {
        endMs = Number(sessionStorage.getItem('antigravity_trial_end_ms') || 0);
    }
    if (!endMs) {
        endMs = Number(localStorage.getItem('paseboda_client_trial_end_' + email) || 0);
    }
    if (!endMs) return 30;
    const diff = endMs - now;
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

function showTrialFeatureLockedModal(featureType = 'generic', customMessage = '') {
    let title = '🔒 Función Exclusiva de Planes Oficiales';
    let icon = '🔒';
    let desc = customMessage || 'Esta herramienta está reservada para cuentas con plan activo de PaseBoda.';

    if (featureType === 'whatsapp') {
        icon = '📲';
        title = 'Envíos Masivos WhatsApp Protegidos';
        desc = customMessage || 'Los despachos oficiales masivos por WhatsApp con confirmación automática RSVP están desactivados durante la prueba de 1 mes para proteger la cuota de la línea oficial. Puedes diseñar y previsualizar plantillas. Activa tu plan para enviar invitaciones masivas reales.';
    } else if (featureType === 'reports' || featureType === 'captain_print') {
        icon = '📑';
        title = 'Descarga e Impresión Oficial en PDF';
        desc = customMessage || 'Puedes explorar la vista previa interactiva en pantalla de este reporte durante tu prueba de 1 mes. Para descargar el PDF en alta resolución o imprimir el Dossier Oficial sin marcas de agua, activa tu plan.';
    } else if (featureType === 'day_d' || featureType === 'hostess') {
        icon = '⚡';
        title = 'Modo Día D y Check-in QR Hostess en Puerta';
        desc = customMessage || 'El escáner QR en vivo para recepcionistas en puerta y la Minuta Interactiva en Vivo son herramientas operativas de ejecución exclusiva para eventos con plan contratado.';
    } else if (featureType === 'invitations') {
        icon = '💌';
        title = 'Publicación de Invitaciones Web Oficiales';
        desc = customMessage || 'La personalización y publicación de enlaces web oficiales con confirmación RSVP para tus invitados requiere la contratación de un plan.';
    }

    let modal = document.getElementById('modalTrialFeatureLocked');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalTrialFeatureLocked';
        modal.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15,23,42,0.85); backdrop-filter:blur(8px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:20px;';
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div style="background:#ffffff; border-radius:24px; max-width:540px; width:100%; padding:36px; box-shadow:0 25px 60px rgba(0,0,0,0.35); text-align:center; position:relative; border:1.5px solid #e2e8f0; animation:modalPopIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);">
            <div style="width:68px; height:68px; border-radius:50%; background:#fef3c7; color:#d97706; display:flex; align-items:center; justify-content:center; font-size:2rem; margin:0 auto 18px; box-shadow:0 8px 20px rgba(217,119,6,0.2);">
                ${icon}
            </div>
            <span style="font-size:0.75rem; text-transform:uppercase; letter-spacing:1.5px; font-weight:800; color:#d97706; display:block; margin-bottom:6px;">
                Modo Prueba de 1 Mes (30 Días)
            </span>
            <h3 style="font-family:'Playfair Display', serif; font-size:1.55rem; color:#0f172a; margin:0 0 12px; font-weight:700;">
                ${title}
            </h3>
            <p style="font-size:0.92rem; color:#475569; line-height:1.55; margin:0 0 24px;">
                ${desc}
            </p>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:16px; margin-bottom:24px; text-align:left;">
                <div style="font-size:0.75rem; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:8px;">
                    ¿Qué desbloqueas al contratar un plan?
                </div>
                <div style="font-size:0.84rem; color:#1e293b; display:flex; flex-direction:column; gap:6px;">
                    <span>✓ <strong>WhatsApp Masivo</strong> con confirmación RSVP con 1 clic.</span>
                    <span>✓ <strong>Dossier Técnico PDF</strong> para el banquete y salón.</span>
                    <span>✓ <strong>Check-in QR Hostess</strong> para recepción en puerta.</span>
                    <span>✓ <strong>Invitaciones Web Oficiales</strong> ilimitadas para tus invitados.</span>
                </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:10px;">
                <button type="button" onclick="closeTrialFeatureLockedModal(); showTab('settings');" style="width:100%; padding:14px; background:linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color:#ffffff; border:none; border-radius:12px; font-weight:800; font-size:0.95rem; cursor:pointer; box-shadow:0 4px 14px rgba(15,23,42,0.25);">
                    💳 Ver Planes & Activar Ahora (Desde $1,990 MXN)
                </button>
                <button type="button" onclick="closeTrialFeatureLockedModal()" style="width:100%; padding:10px; background:transparent; color:#64748b; border:none; font-weight:700; font-size:0.84rem; cursor:pointer;">
                    Continuar en Modo Prueba (Mesas 2D & CRM)
                </button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
}

function closeTrialFeatureLockedModal() {
    const modal = document.getElementById('modalTrialFeatureLocked');
    if (modal) modal.style.display = 'none';
}

function showTrialExpiredFreezeModal(agencyName = '', trialEndMs = 0) {
    let modal = document.getElementById('modalTrialExpiredFreeze');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalTrialExpiredFreeze';
        modal.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15,23,42,0.96); backdrop-filter:blur(16px); z-index:99999999; display:flex; align-items:center; justify-content:center; padding:20px;';
        document.body.appendChild(modal);
    }

    const email = (sessionStorage.getItem(AUTH_CONFIG.USER_KEY) || '').toLowerCase();
    const clients = typeof getClientsDatabase === 'function' ? getClientsDatabase() : [];
    const client = clients.find(c => c.email.toLowerCase() === email);
    const agency = agencyName || (client ? client.agencyName : 'tu cuenta');

    modal.innerHTML = `
        <div style="background:#ffffff; border-radius:28px; max-width:620px; width:100%; padding:44px 36px; box-shadow:0 30px 80px rgba(0,0,0,0.5); text-align:center; position:relative; border:2px solid #cbd5e1; animation:modalPopIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);">
            <div style="width:76px; height:76px; border-radius:50%; background:#fee2e2; color:#ef4444; display:flex; align-items:center; justify-content:center; font-size:2.4rem; margin:0 auto 20px; box-shadow:0 8px 24px rgba(239,68,68,0.25);">
                🔒
            </div>
            
            <span style="font-size:0.75rem; text-transform:uppercase; letter-spacing:2px; font-weight:800; color:#ef4444; background:#fef2f2; padding:4px 12px; border-radius:20px; display:inline-block; margin-bottom:12px;">
                Periodo de Prueba de 30 Días Concluido
            </span>

            <h2 style="font-family:'Playfair Display', serif; font-size:1.85rem; color:#0f172a; margin:0 0 14px; font-weight:700;">
                Tu evento y mesas siguen 100% seguros
            </h2>

            <p style="font-size:0.95rem; color:#475569; line-height:1.6; margin:0 0 20px;">
                Estimad@ <strong>${agency}</strong>, tu prueba gratuita de 30 días ha finalizado. 
                <br>
                ✨ <strong>Todo tu trabajo está protegido:</strong> Tus invitados registrados, el acomodo de tus mesas 2D y las notas de tu banquete siguen guardados y resguardados en nuestros servidores.
            </p>

            <div style="background:#fffbeb; border:1.5px solid #fde68a; border-radius:14px; padding:14px 18px; margin-bottom:26px; text-align:left; display:flex; align-items:center; gap:12px;">
                <span style="font-size:1.4rem;">⏳</span>
                <div style="font-size:0.83rem; color:#92400e; line-height:1.45;">
                    <strong>Política de Resguardo de Datos (60 días):</strong> Tus proyectos se conservarán resguardados de forma segura durante 60 días antes del archivo definitivo. Activa tu plan para desbloquear el acceso de inmediato.
                </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:20px;">
                <div style="border:1.5px solid #cbd5e1; border-radius:16px; padding:18px; text-align:left; display:flex; flex-direction:column; justify-content:space-between; background:#f8fafc;">
                    <div>
                        <span style="font-size:0.7rem; font-weight:800; color:#64748b; text-transform:uppercase; display:block;">Para Parejas (1 Boda)</span>
                        <h4 style="font-size:1.05rem; font-weight:800; color:#0f172a; margin:4px 0 8px;">Pase Boda Única</h4>
                        <div style="font-size:1.35rem; font-weight:900; color:#0f172a; margin-bottom:6px;">$4,820 <small style="font-size:0.75rem; color:#64748b;">MXN</small></div>
                        <p style="font-size:0.75rem; color:#475569; margin:0 0 12px;">12 meses sin mensualidades recurrentes. Incluye Invitación Web y WhatsApp.</p>
                    </div>
                    <button type="button" onclick="openStripeCheckoutModal('single_wedding', 'one_time')" style="width:100%; padding:10px; background:#0f172a; color:#ffffff; border:none; border-radius:10px; font-weight:800; font-size:0.82rem; cursor:pointer;">
                        💳 Pagar $4,820
                    </button>
                </div>

                <div style="border:2px solid #c59b27; border-radius:16px; padding:18px; text-align:left; display:flex; flex-direction:column; justify-content:space-between; background:#fffdf8; box-shadow:0 6px 20px rgba(197,155,39,0.15);">
                    <div>
                        <span style="font-size:0.7rem; font-weight:800; color:#b45309; text-transform:uppercase; display:block;">Wedding Planners</span>
                        <h4 style="font-size:1.05rem; font-weight:800; color:#0f172a; margin:4px 0 8px;">Plan Signature Pro</h4>
                        <div style="font-size:1.35rem; font-weight:900; color:#b45309; margin-bottom:6px;">$1,990 <small style="font-size:0.75rem; color:#64748b;">MXN / mes</small></div>
                        <p style="font-size:0.75rem; color:#475569; margin:0 0 12px;">Hasta 10 bodas simultáneas, marca blanca y soporte para eventos.</p>
                    </div>
                    <button type="button" onclick="openStripeCheckoutModal('intermediate', 'monthly')" style="width:100%; padding:10px; background:linear-gradient(135deg, #c59b27 0%, #947118 100%); color:#ffffff; border:none; border-radius:10px; font-weight:800; font-size:0.82rem; cursor:pointer; box-shadow:0 4px 12px rgba(197,155,39,0.35);">
                        ✨ Pagar $1,990 / mes
                    </button>
                </div>
            </div>

            <div style="display:flex; justify-content:center; align-items:center; gap:16px;">
                <button type="button" onclick="exitDemoMode()" style="background:transparent; border:none; color:#64748b; font-size:0.82rem; font-weight:700; cursor:pointer; text-decoration:underline;">
                    🚪 Cerrar Sesión
                </button>
                <span style="color:#cbd5e1;">•</span>
                <a href="https://wa.me/528122199352?text=Hola%20Luis,%20mi%20periodo%20de%20prueba%20en%20PaseBoda%20ha%20terminado%20y%20quiero%20reactivar%20mi%20cuenta" target="_blank" style="color:#16a34a; font-size:0.82rem; font-weight:800; text-decoration:none; display:inline-flex; align-items:center; gap:4px;">
                    💬 WhatsApp de Soporte (81 2219 9352)
                </a>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
}

window.isAccountInTrial = isAccountInTrial;
window.isAccountTrialExpired = isAccountTrialExpired;
window.getTrialDaysRemaining = getTrialDaysRemaining;
window.showTrialFeatureLockedModal = showTrialFeatureLockedModal;
window.closeTrialFeatureLockedModal = closeTrialFeatureLockedModal;
window.showTrialExpiredFreezeModal = showTrialExpiredFreezeModal;

