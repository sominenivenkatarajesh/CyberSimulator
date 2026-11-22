/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - APPLICATION LOGIC (app.js)
 * Safe educational cybersecurity visual demo.
 * Handles page logic for Login, Register, Forgot Password, and Dashboard.
 * ==============================================================================
 */

// ------------------------------------------------------------------------------
// DEMO CREDENTIAL NOTICE
// ------------------------------------------------------------------------------
// DEMO ONLY: Storing passwords in localStorage without hashing is strictly for
// client-side educational/demonstration purposes. In a real-world production
// application, never store raw passwords or handle credential storage insecurely
// on the client side. Always use HTTPS, salt + cryptographic hash functions
// (such as bcrypt/Argon2) on a hardened server backend.

document.addEventListener('DOMContentLoaded', () => {
  // ============================================================================
  // 1. DATA ACCESS & STORAGE HELPERS
  // ============================================================================
  const STORAGE_KEY = 'cyber_simulator_users';
  const SESSION_KEY = 'cyber_active_user';
  const API_BASE = (window.location.port === '5000' || !window.location.port) 
    ? '/api/auth' 
    : 'http://localhost:5000/api/auth';

  function getStoredUsers() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error reading localStorage users:', e);
      return [];
    }
  }

  function saveStoredUsers(users) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
    } catch (e) {
      console.error('Error saving to localStorage:', e);
    }
  }

  function getActiveSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setActiveSession(user) {
    try {
      const data = JSON.stringify({
        username: user.username,
        fullname: user.fullname || user.username,
        email: user.email || '',
        avatar: user.avatar || ''
      });
      sessionStorage.setItem(SESSION_KEY, data);
      localStorage.setItem(SESSION_KEY, data);
    } catch (e) {}
  }

  function clearActiveSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem('cyber_token');
      localStorage.removeItem('cyber_token');
    } catch (e) {}
  }

  // ============================================================================
  // 2. SHARED UI UTILITIES & TRANSITIONS
  // ============================================================================
  const glassCard = document.getElementById('glass-card');
  const formSection = document.querySelector('.form-section');

  function navigateTo(url) {
    if (formSection) {
      formSection.classList.add('form-panel-exit');
      setTimeout(() => {
        window.location.href = url;
      }, 380);
    } else {
      window.location.href = url;
    }
  }

  // Intercept navigation links for smooth 0.4s fade & slide
  document.querySelectorAll('a[href$=".html"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = link.getAttribute('href');
      if (target && !target.startsWith('#') && !target.startsWith('http')) {
        e.preventDefault();
        navigateTo(target);
      }
    });
  });

  function triggerCardShake() {
    if (!glassCard) return;
    glassCard.classList.remove('glitch-shake');
    void glassCard.offsetWidth; // Force CSS reflow
    glassCard.classList.add('glitch-shake');
    setTimeout(() => {
      glassCard.classList.remove('glitch-shake');
    }, 550);
  }

  function triggerSphereError() {
    if (window.sphere && typeof window.sphere.flashError === 'function') {
      window.sphere.flashError();
    }
  }

  function triggerSphereSuccess() {
    if (window.sphere && typeof window.sphere.flashSuccess === 'function') {
      window.sphere.flashSuccess();
    }
  }

  function setFieldError(groupEl, errorEl, message) {
    if (groupEl) groupEl.classList.add('has-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('active');
    }
  }

  function clearFieldError(groupEl, errorEl) {
    if (groupEl) groupEl.classList.remove('has-error');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('active');
    }
  }

  function showAlert(containerEl, messageHtml, isSuccess = false) {
    if (!containerEl) return;
    containerEl.className = 'system-alert ' + (isSuccess ? 'success' : 'error');
    const iconEl = containerEl.querySelector('.alert-icon');
    const msgEl = containerEl.querySelector('.alert-msg');
    if (iconEl) iconEl.textContent = isSuccess ? '✓' : '!';
    if (msgEl) {
      msgEl.innerHTML = messageHtml;
      // Handle alert links clicked inside error messages
      const link = msgEl.querySelector('a');
      if (link) {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          navigateTo(link.getAttribute('href'));
        });
      }
    }
  }

  function hideAlert(containerEl) {
    if (containerEl) {
      containerEl.className = 'system-alert';
    }
  }

  // Typewriter effect on titles
  const typewriterTitle = document.getElementById('typewriter-title');
  if (typewriterTitle) {
    const rawText = typewriterTitle.getAttribute('data-title') || typewriterTitle.textContent.trim();
    typewriterTitle.textContent = '';
    let idx = 0;
    function typeEffect() {
      if (idx < rawText.length) {
        typewriterTitle.textContent += rawText.charAt(idx);
        idx++;
        setTimeout(typeEffect, 75);
      }
    }
    typeEffect();
  }

  // Bind keypress pulse to sphere
  function bindKeypressPulse(inputEl) {
    if (!inputEl) return;
    const pulse = () => {
      if (window.sphere && typeof window.sphere.triggerKeyPulse === 'function') {
        window.sphere.triggerKeyPulse();
      }
    };
    inputEl.addEventListener('keydown', pulse);
    inputEl.addEventListener('input', pulse);
  }

  // Bind password focus (dims network, shows lock) & eye toggle
  function bindPasswordControls(passInput, toggleBtn) {
    if (!passInput) return;
    bindKeypressPulse(passInput);

    passInput.addEventListener('focus', () => {
      if (window.sphere && typeof window.sphere.setPasswordFocus === 'function') {
        window.sphere.setPasswordFocus(true);
      }
    });

    passInput.addEventListener('blur', () => {
      if (window.sphere && typeof window.sphere.setPasswordFocus === 'function') {
        window.sphere.setPasswordFocus(false);
      }
    });

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const isHidden = passInput.type === 'password';
        passInput.type = isHidden ? 'text' : 'password';
        toggleBtn.classList.toggle('is-revealed', isHidden);
        toggleBtn.setAttribute('aria-label', isHidden ? 'Hide access key' : 'Show access key');
      });
    }
  }

  // Password Strength Meter evaluator
  function evaluatePasswordStrength(password, segElements, labelElement) {
    if (!segElements || !labelElement) return 0;
    segElements.forEach((s) => (s.className = 'meter-segment'));

    if (!password || password.length === 0) {
      labelElement.textContent = 'STRENGTH: WAITING';
      labelElement.style.color = 'var(--color-text-dim)';
      return 0;
    }

    if (password.length < 8) {
      segElements[0].classList.add('meter-weak');
      labelElement.textContent = 'STRENGTH: TOO SHORT (MIN 8)';
      labelElement.style.color = 'var(--cyber-red)';
      return 1;
    }

    let score = 0;
    if (password.length >= 8) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;

    if (score <= 1) {
      segElements[0].classList.add('meter-weak');
      labelElement.textContent = 'STRENGTH: WEAK';
      labelElement.style.color = 'var(--cyber-red)';
    } else if (score === 2) {
      segElements[0].classList.add('meter-fair');
      segElements[1].classList.add('meter-fair');
      labelElement.textContent = 'STRENGTH: FAIR';
      labelElement.style.color = '#FFB300';
    } else if (score === 3) {
      segElements[0].classList.add('meter-strong');
      segElements[1].classList.add('meter-strong');
      segElements[2].classList.add('meter-strong');
      labelElement.textContent = 'STRENGTH: STRONG';
      labelElement.style.color = 'var(--neon-cyan)';
    } else {
      segElements.forEach((s) => s.classList.add('meter-cyber'));
      labelElement.textContent = 'STRENGTH: CYBER-GRADE';
      labelElement.style.color = 'var(--neon-green)';
    }
    return score;
  }

  // Button Ripple Effect
  document.querySelectorAll('.cyber-btn').forEach((btn) => {
    btn.addEventListener('click', function (e) {
      const rippleContainer = this.querySelector('.btn-ripple-container');
      if (!rippleContainer) return;

      const rect = this.getBoundingClientRect();
      const circle = document.createElement('span');
      circle.classList.add('ripple-circle');
      const size = Math.max(rect.width, rect.height);
      circle.style.width = circle.style.height = `${size}px`;
      circle.style.left = `${e.clientX - rect.left - size / 2}px`;
      circle.style.top = `${e.clientY - rect.top - size / 2}px`;

      rippleContainer.appendChild(circle);
      setTimeout(() => circle.remove(), 600);
    });
  });

  // ============================================================================
  // 3. PAGE LOGIC: LOGIN (index.html)
  // ============================================================================
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    const loginUser = document.getElementById('login-username');
    const loginPass = document.getElementById('login-password');
    const loginEye = document.getElementById('login-eye-toggle');
    const groupUser = document.getElementById('login-group-username');
    const groupPass = document.getElementById('login-group-password');
    const errUser = document.getElementById('login-username-error');
    const errPass = document.getElementById('login-password-error');
    const alertBox = document.getElementById('system-alert');
    const simView = document.getElementById('simulation-loading-view');
    const simBar = document.getElementById('sim-progress-bar');
    const simLog = document.getElementById('sim-log-text');
    let isSuccess = false;

    bindKeypressPulse(loginUser);
    bindPasswordControls(loginPass, loginEye);

    loginUser.addEventListener('input', () => clearFieldError(groupUser, errUser));
    loginPass.addEventListener('input', () => clearFieldError(groupPass, errPass));

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSuccess) return;

      clearFieldError(groupUser, errUser);
      clearFieldError(groupPass, errPass);
      hideAlert(alertBox);

      const usernameVal = loginUser.value.trim();
      const passwordVal = loginPass.value;
      let hasError = false;

      if (!usernameVal) {
        setFieldError(groupUser, errUser, 'Agent ID / Username is required.');
        hasError = true;
      }
      if (!passwordVal) {
        setFieldError(groupPass, errPass, 'Access Key / Password is required.');
        hasError = true;
      }

      if (hasError) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'AUTHENTICATION REJECTED: REQUIRED FIELDS MISSING', false);
        return;
      }

      const submitBtn = document.getElementById('btn-login-submit');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: usernameVal, password: passwordVal })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          if (res.status === 404 || (data.error && data.error.includes('not found'))) {
            setFieldError(groupUser, errUser, 'Account not found.');
            showAlert(
              alertBox,
              'Account not found. <a href="register.html" class="alert-link">Create a new account.</a>',
              false
            );
          } else {
            setFieldError(groupPass, errPass, 'Invalid access key / password.');
            showAlert(alertBox, 'ACCESS DENIED: INVALID AGENT CREDENTIALS', false);
          }
          triggerCardShake();
          triggerSphereError();
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        // Authentication Success
        isSuccess = true;
        setActiveSession(data.user);
        if (data.token) {
          try { 
            sessionStorage.setItem('cyber_token', data.token); 
            localStorage.setItem('cyber_token', data.token);
          } catch(e){}
        }
        showAlert(alertBox, `ACCESS GRANTED // WELCOME AGENT ${data.user.username.toUpperCase()}`, true);
        triggerSphereSuccess();

        // Show mock loader view and redirect
        loginForm.style.display = 'none';
        if (simView) simView.classList.add('active');

        let progress = 0;
        const timer = setInterval(() => {
          progress += 10;
          if (simBar) simBar.style.width = `${progress}%`;
          if (progress >= 100) {
            clearInterval(timer);
            setTimeout(() => {
              navigateTo('dashboard.html');
            }, 300);
          }
        }, 50);
      } catch (err) {
        // Offline demo fallback
        const users = getStoredUsers();
        const isAdmin = usernameVal.toLowerCase() === 'admin';
        const foundUser = users.find(
          (u) => u.username && u.username.toLowerCase() === usernameVal.toLowerCase()
        );

        if (!isAdmin && !foundUser) {
          setFieldError(groupUser, errUser, 'Account not found.');
          triggerCardShake();
          triggerSphereError();
          showAlert(
            alertBox,
            'Account not found. <a href="register.html" class="alert-link">Create a new account.</a>',
            false
          );
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        let authenticated = null;
        if (isAdmin && passwordVal === 'cyber123') {
          authenticated = { username: 'admin', fullname: 'System Administrator' };
        } else if (foundUser && foundUser.password === passwordVal) {
          authenticated = foundUser;
        }

        if (!authenticated) {
          setFieldError(groupPass, errPass, 'Invalid access key / password.');
          triggerCardShake();
          triggerSphereError();
          showAlert(alertBox, 'ACCESS DENIED: INVALID AGENT CREDENTIALS', false);
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        isSuccess = true;
        setActiveSession(authenticated);
        showAlert(alertBox, `ACCESS GRANTED // WELCOME AGENT ${authenticated.username.toUpperCase()}`, true);
        triggerSphereSuccess();
        loginForm.style.display = 'none';
        if (simView) simView.classList.add('active');
        setTimeout(() => navigateTo('dashboard.html'), 800);
      }
    });
  }

  // ============================================================================
  // 4. PAGE LOGIC: REGISTER (register.html)
  // ============================================================================
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    const regFullname = document.getElementById('reg-fullname');
    const regUsername = document.getElementById('reg-username');
    const regEmail = document.getElementById('reg-email');
    const regPassword = document.getElementById('reg-password');
    const regConfirm = document.getElementById('reg-confirm');

    const regEye1 = document.getElementById('reg-eye-toggle-1');
    const regEye2 = document.getElementById('reg-eye-toggle-2');

    const grpFullname = document.getElementById('reg-group-fullname');
    const grpUsername = document.getElementById('reg-group-username');
    const grpEmail = document.getElementById('reg-group-email');
    const grpPassword = document.getElementById('reg-group-password');
    const grpConfirm = document.getElementById('reg-group-confirm');

    const errFullname = document.getElementById('reg-fullname-error');
    const errUsername = document.getElementById('reg-username-error');
    const errEmail = document.getElementById('reg-email-error');
    const errPassword = document.getElementById('reg-password-error');
    const errConfirm = document.getElementById('reg-confirm-error');

    const segments = [
      document.getElementById('seg-1'),
      document.getElementById('seg-2'),
      document.getElementById('seg-3'),
      document.getElementById('seg-4')
    ];
    const strengthLabel = document.getElementById('strength-label');
    const alertBox = document.getElementById('system-alert');

    [regFullname, regUsername, regEmail].forEach(bindKeypressPulse);
    bindPasswordControls(regPassword, regEye1);
    bindPasswordControls(regConfirm, regEye2);

    regPassword.addEventListener('input', () => {
      evaluatePasswordStrength(regPassword.value, segments, strengthLabel);
      clearFieldError(grpPassword, errPassword);
    });

    [regFullname, regUsername, regEmail, regConfirm].forEach((el) => {
      if (el) el.addEventListener('input', () => {
        clearFieldError(el.parentElement.parentElement, el.parentElement.parentElement.querySelector('.input-error-msg'));
      });
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      [
        [grpFullname, errFullname],
        [grpUsername, errUsername],
        [grpEmail, errEmail],
        [grpPassword, errPassword],
        [grpConfirm, errConfirm]
      ].forEach(([g, err]) => clearFieldError(g, err));
      hideAlert(alertBox);

      const fullnameVal = regFullname.value.trim();
      const usernameVal = regUsername.value.trim();
      const emailVal = regEmail.value.trim();
      const passwordVal = regPassword.value;
      const confirmVal = regConfirm.value;
      let hasError = false;

      // 1. Full name
      if (!fullnameVal) {
        setFieldError(grpFullname, errFullname, 'Full operator name is required.');
        hasError = true;
      }

      // 2. Username
      if (!usernameVal) {
        setFieldError(grpUsername, errUsername, 'Agent codename / username is required.');
        hasError = true;
      } else if (usernameVal.length < 3) {
        setFieldError(grpUsername, errUsername, 'Username must be at least 3 characters.');
        hasError = true;
      }

      // 3. Email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (!emailVal) {
        setFieldError(grpEmail, errEmail, 'Communication relay (email) is required.');
        hasError = true;
      } else if (!emailRegex.test(emailVal)) {
        setFieldError(grpEmail, errEmail, 'Please enter a valid relay email address.');
        hasError = true;
      }

      // 4. Password min 8 chars
      if (!passwordVal) {
        setFieldError(grpPassword, errPassword, 'Encryption key (password) is required.');
        hasError = true;
      } else if (passwordVal.length < 8) {
        setFieldError(grpPassword, errPassword, 'Encryption key must be at least 8 characters.');
        hasError = true;
      }

      // 5. Passwords match
      if (!confirmVal) {
        setFieldError(grpConfirm, errConfirm, 'Confirm encryption key is required.');
        hasError = true;
      } else if (passwordVal !== confirmVal) {
        setFieldError(grpConfirm, errConfirm, 'Encryption keys do not match.');
        hasError = true;
      }

      if (hasError) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'ENROLLMENT HALTED: PLEASE RESOLVE VALIDATION CONFLICTS', false);
        return;
      }

      const submitBtn = document.getElementById('btn-register-submit');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullname: fullnameVal,
            username: usernameVal,
            email: emailVal,
            password: passwordVal
          })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          if (data.error && data.error.includes('Codename')) {
            setFieldError(grpUsername, errUsername, data.error);
          } else if (data.error && data.error.includes('email')) {
            setFieldError(grpEmail, errEmail, data.error);
          } else {
            showAlert(alertBox, data.error || 'Enrollment rejected.', false);
          }
          triggerCardShake();
          triggerSphereError();
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        // Mirror in localStorage for client persistence
        const users = getStoredUsers();
        users.push({
          fullname: fullnameVal,
          username: usernameVal,
          email: emailVal,
          password: passwordVal,
          registeredAt: new Date().toISOString()
        });
        saveStoredUsers(users);

        triggerSphereSuccess();
        showAlert(
          alertBox,
          `CLEARANCE GRANTED // OPERATOR ${usernameVal.toUpperCase()} ENROLLED. REDIRECTING TO LOGIN...`,
          true
        );

        setTimeout(() => {
          navigateTo('index.html');
        }, 1500);
      } catch (netErr) {
        // Fallback for offline client demo
        const users = getStoredUsers();
        if (
          usernameVal.toLowerCase() === 'admin' ||
          users.some((u) => u.username && u.username.toLowerCase() === usernameVal.toLowerCase())
        ) {
          setFieldError(grpUsername, errUsername, 'Codename already taken in security registry.');
          triggerCardShake();
          triggerSphereError();
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        if (users.some((u) => u.email && u.email.toLowerCase() === emailVal.toLowerCase())) {
          setFieldError(grpEmail, errEmail, 'An account with this email already exists.');
          triggerCardShake();
          triggerSphereError();
          if (submitBtn) submitBtn.disabled = false;
          return;
        }

        users.push({
          fullname: fullnameVal,
          username: usernameVal,
          email: emailVal,
          password: passwordVal,
          registeredAt: new Date().toISOString()
        });
        saveStoredUsers(users);

        triggerSphereSuccess();
        showAlert(
          alertBox,
          `CLEARANCE GRANTED // OPERATOR ${usernameVal.toUpperCase()} ENROLLED. REDIRECTING TO LOGIN...`,
          true
        );

        setTimeout(() => {
          navigateTo('index.html');
        }, 1500);
      }
    });
  }

  // ============================================================================
  // 5. PAGE LOGIC: FORGOT PASSWORD (forgot.html)
  // ============================================================================
  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) {
    // Ensure sphere starts in locked mode on this page
    if (window.sphere && typeof window.sphere.setLockMode === 'function') {
      window.sphere.setLockMode(true);
    }

    let currentStep = 1;
    let targetUserEmail = '';
    let resetAuthToken = null;
    let resendCountdown = 30;
    let resendInterval = null;

    // Step elements
    const dot1 = document.getElementById('dot-1');
    const dot2 = document.getElementById('dot-2');
    const dot3 = document.getElementById('dot-3');
    const line1 = document.getElementById('line-1');
    const line2 = document.getElementById('line-2');

    const panelStep1 = document.getElementById('step-panel-1');
    const panelStep2 = document.getElementById('step-panel-2');
    const panelStep3 = document.getElementById('step-panel-3');

    const alertBox = document.getElementById('system-alert');

    // Step 1: Email Form
    const inputEmail = document.getElementById('forgot-email');
    const groupEmail = document.getElementById('forgot-group-email');
    const errEmail = document.getElementById('forgot-email-error');
    const btnSendOtp = document.getElementById('btn-send-otp');

    bindKeypressPulse(inputEmail);
    inputEmail.addEventListener('input', () => clearFieldError(groupEmail, errEmail));

    // Step 2: OTP boxes
    const otpBoxes = Array.from(document.querySelectorAll('.otp-box'));
    const btnVerifyOtp = document.getElementById('btn-verify-otp');
    const otpTargetDisplay = document.getElementById('otp-target-display');
    const btnResend = document.getElementById('btn-resend-code');
    const resendTimerDisplay = document.getElementById('resend-timer-text');

    // Step 3: Reset Password
    const inputNewPass = document.getElementById('reset-new-password');
    const inputConfirmPass = document.getElementById('reset-confirm-password');
    const eyeReset1 = document.getElementById('reset-eye-1');
    const eyeReset2 = document.getElementById('reset-eye-2');
    const grpNewPass = document.getElementById('reset-group-new-password');
    const grpConfirmPass = document.getElementById('reset-group-confirm-password');
    const errNewPass = document.getElementById('reset-new-password-error');
    const errConfirmPass = document.getElementById('reset-confirm-password-error');
    const btnUpdateKey = document.getElementById('btn-update-key');
    const segmentsReset = [
      document.getElementById('seg-reset-1'),
      document.getElementById('seg-reset-2'),
      document.getElementById('seg-reset-3'),
      document.getElementById('seg-reset-4')
    ];
    const strengthResetLabel = document.getElementById('strength-reset-label');

    bindPasswordControls(inputNewPass, eyeReset1);
    bindPasswordControls(inputConfirmPass, eyeReset2);

    inputNewPass.addEventListener('input', () => {
      evaluatePasswordStrength(inputNewPass.value, segmentsReset, strengthResetLabel);
      clearFieldError(grpNewPass, errNewPass);
    });
    inputConfirmPass.addEventListener('input', () => {
      clearFieldError(grpConfirmPass, errConfirmPass);
    });

    // Step Transition Function
    function setStep(stepNum) {
      currentStep = stepNum;
      hideAlert(alertBox);

      // Update dots and lines
      [dot1, dot2, dot3].forEach((dot, idx) => {
        const num = idx + 1;
        dot.classList.remove('active', 'completed');
        if (num === stepNum) dot.classList.add('active');
        else if (num < stepNum) dot.classList.add('completed');
      });

      if (line1) line1.classList.toggle('completed', stepNum >= 2);
      if (line2) line2.classList.toggle('completed', stepNum >= 3);

      // Slide & fade panels
      [panelStep1, panelStep2, panelStep3].forEach((panel, idx) => {
        const num = idx + 1;
        if (num === stepNum) {
          panel.classList.add('active');
        } else {
          panel.classList.remove('active');
        }
      });
    }

    // 30-second Resend Timer Engine
    function startResendTimer() {
      resendCountdown = 30;
      if (btnResend) btnResend.disabled = true;
      if (resendTimerDisplay) resendTimerDisplay.textContent = `Resend code in ${resendCountdown}s`;

      if (resendInterval) clearInterval(resendInterval);
      resendInterval = setInterval(() => {
        resendCountdown--;
        if (resendCountdown <= 0) {
          clearInterval(resendInterval);
          if (btnResend) btnResend.disabled = false;
          if (resendTimerDisplay) resendTimerDisplay.textContent = 'Code expired?';
        } else {
          if (resendTimerDisplay) resendTimerDisplay.textContent = `Resend code in ${resendCountdown}s`;
        }
      }, 1000);
    }

    if (btnResend) {
      btnResend.addEventListener('click', async (e) => {
        e.preventDefault();
        if (btnResend.disabled || !targetUserEmail) return;

        btnResend.disabled = true;
        try {
          const res = await fetch(`${API_BASE}/forgot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: targetUserEmail })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showAlert(alertBox, 'Code sent. Check your email.', true);
            startResendTimer();
          } else {
            showAlert(alertBox, data.error || 'Failed to resend code.', false);
            btnResend.disabled = false;
          }
        } catch (err) {
          showAlert(alertBox, 'Failed to connect to relay server.', false);
          btnResend.disabled = false;
        }
      });
    }

    // --- STEP 1 SUBMIT ---
    btnSendOtp.addEventListener('click', async (e) => {
      e.preventDefault();
      clearFieldError(groupEmail, errEmail);
      hideAlert(alertBox);

      const emailVal = inputEmail.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

      if (!emailVal) {
        setFieldError(groupEmail, errEmail, 'Account email is required.');
        triggerCardShake();
        triggerSphereError();
        return;
      }
      if (!emailRegex.test(emailVal)) {
        setFieldError(groupEmail, errEmail, 'Please enter a valid relay email.');
        triggerCardShake();
        triggerSphereError();
        return;
      }

      btnSendOtp.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/forgot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailVal })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          triggerCardShake();
          triggerSphereError();
          showAlert(alertBox, data.error || 'Failed to dispatch recovery code.', false);
          btnSendOtp.disabled = false;
          return;
        }

        targetUserEmail = emailVal;
        if (otpTargetDisplay) otpTargetDisplay.textContent = targetUserEmail;

        // Advance to step 2 & show "Code sent. Check your email."
        setStep(2);
        showAlert(alertBox, 'Code sent. Check your email.', true);
        startResendTimer();
        otpBoxes.forEach((b) => (b.value = ''));
        setTimeout(() => otpBoxes[0].focus(), 150);
      } catch (err) {
        // Fallback for offline demo
        targetUserEmail = emailVal;
        if (otpTargetDisplay) otpTargetDisplay.textContent = targetUserEmail;
        setStep(2);
        showAlert(alertBox, 'Code sent. Check your email.', true);
        startResendTimer();
        otpBoxes.forEach((b) => (b.value = ''));
        setTimeout(() => otpBoxes[0].focus(), 150);
      } finally {
        btnSendOtp.disabled = false;
      }
    });

    // --- STEP 2: OTP AUTO-FOCUS, BACKSPACE & PASTE ---
    otpBoxes.forEach((box, index) => {
      bindKeypressPulse(box);

      box.addEventListener('input', (e) => {
        box.classList.remove('has-error');
        const val = e.target.value.replace(/[^0-9]/g, '');
        box.value = val ? val[0] : '';

        if (box.value && index < otpBoxes.length - 1) {
          otpBoxes[index + 1].focus();
        }
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && index > 0) {
          otpBoxes[index - 1].focus();
          otpBoxes[index - 1].value = '';
        }
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasteData = (e.clipboardData || window.clipboardData).getData('text');
        const digits = pasteData.replace(/[^0-9]/g, '').slice(0, 6);

        digits.split('').forEach((digit, i) => {
          if (otpBoxes[i]) {
            otpBoxes[i].value = digit;
            otpBoxes[i].classList.remove('has-error');
          }
        });

        const nextIdx = Math.min(digits.length, otpBoxes.length - 1);
        otpBoxes[nextIdx].focus();
      });
    });

    // Step 2 Submit (Verify OTP)
    btnVerifyOtp.addEventListener('click', async (e) => {
      e.preventDefault();
      hideAlert(alertBox);

      const enteredCode = otpBoxes.map((b) => b.value).join('');

      if (enteredCode.length < 6) {
        otpBoxes.forEach((b) => b.classList.add('has-error'));
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'SECURITY CHALLENGE: ENTER ALL 6 DIGITS', false);
        return;
      }

      btnVerifyOtp.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: targetUserEmail, code: enteredCode })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          otpBoxes.forEach((b) => b.classList.add('has-error'));
          triggerCardShake();
          triggerSphereError();

          if (data.attemptsRemaining !== undefined) {
            showAlert(
              alertBox,
              `Wrong code. Try again. (${data.attemptsRemaining} attempt${data.attemptsRemaining === 1 ? '' : 's'} left)`,
              false
            );
          } else if (data.invalidated) {
            showAlert(
              alertBox,
              'Too many wrong attempts. Code invalidated. Request a new one.',
              false
            );
          } else {
            showAlert(alertBox, data.error || 'Wrong code. Try again.', false);
          }
          btnVerifyOtp.disabled = false;
          return;
        }

        // Successfully verified by server
        resetAuthToken = data.resetToken;
        if (resendInterval) clearInterval(resendInterval);

        // Only when the server accepts the code, show step 3
        setStep(3);
        setTimeout(() => inputNewPass.focus(), 150);
      } catch (err) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'Communication error with relay server. Try again.', false);
      } finally {
        btnVerifyOtp.disabled = false;
      }
    });

    // --- STEP 3: RESET PASSWORD SUBMIT ---
    btnUpdateKey.addEventListener('click', async (e) => {
      e.preventDefault();
      clearFieldError(grpNewPass, errNewPass);
      clearFieldError(grpConfirmPass, errConfirmPass);
      hideAlert(alertBox);

      // Verify that user reached step 3 through server validation
      if (!resetAuthToken) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'SECURITY VIOLATION: VERIFICATION CODE REQUIRED BEFORE ACCESS KEY UPDATE', false);
        setStep(2);
        return;
      }

      const newPassVal = inputNewPass.value;
      const confirmPassVal = inputConfirmPass.value;
      let hasError = false;

      if (!newPassVal) {
        setFieldError(grpNewPass, errNewPass, 'New encryption key is required.');
        hasError = true;
      } else if (newPassVal.length < 8) {
        setFieldError(grpNewPass, errNewPass, 'Key must be at least 8 characters.');
        hasError = true;
      }

      if (!confirmPassVal) {
        setFieldError(grpConfirmPass, errConfirmPass, 'Please confirm your key.');
        hasError = true;
      } else if (newPassVal !== confirmPassVal) {
        setFieldError(grpConfirmPass, errConfirmPass, 'Encryption keys do not match.');
        hasError = true;
      }

      if (hasError) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'RESET HALTED: VALIDATION CONFLICTS DETECTED', false);
        return;
      }

      btnUpdateKey.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resetToken: resetAuthToken,
            newPassword: newPassVal
          })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          triggerCardShake();
          triggerSphereError();
          showAlert(alertBox, data.error || 'Failed to update access key.', false);
          btnUpdateKey.disabled = false;
          return;
        }

        // Trigger green shield wave on sphere
        triggerSphereSuccess();
        showAlert(alertBox, 'ACCESS KEY UPDATED // SECURING PROTOCOLS. REDIRECTING...', true);

        // Update local client demo record if exists
        const users = getStoredUsers();
        users.forEach((u) => {
          if (u.email && u.email.toLowerCase() === targetUserEmail.toLowerCase()) {
            u.password = newPassVal;
          }
        });
        saveStoredUsers(users);

        setTimeout(() => {
          navigateTo('index.html');
        }, 2000);
      } catch (err) {
        triggerCardShake();
        triggerSphereError();
        showAlert(alertBox, 'Relay error during key update. Try again.', false);
        btnUpdateKey.disabled = false;
      }
    });
  }

  // ============================================================================
  // 6. PAGE LOGIC: DASHBOARD (dashboard.html)
  // ============================================================================
  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    const activeUser = getActiveSession();

    // Redirect to login if not signed in
    if (!activeUser || !activeUser.username) {
      window.location.href = 'index.html';
      return;
    }

    // Populate user's name
    const dashNameEl = document.getElementById('dash-agent-name');
    const navAgentId = document.getElementById('nav-agent-id');
    const heroOperator = document.getElementById('hero-operator-name');

    const displayName = activeUser.fullname || activeUser.username;
    if (dashNameEl) dashNameEl.textContent = displayName;
    if (navAgentId) navAgentId.textContent = activeUser.username.toUpperCase();
    if (heroOperator) heroOperator.textContent = `Agent ${displayName}`;

    // Wire Logout Button
    btnLogout.addEventListener('click', (e) => {
      e.preventDefault();
      clearActiveSession();
      const dashWrapper = document.querySelector('.dashboard-wrapper');
      if (dashWrapper) {
        dashWrapper.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
        dashWrapper.style.opacity = '0';
        dashWrapper.style.transform = 'translateY(-10px)';
      }
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 400);
    });
  }
});
