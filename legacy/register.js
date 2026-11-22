/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - REGISTER CONTROLLER (register.js)
 * Handles operator registration, password validation, strength meter,
 * localStorage credential persistence, and smooth page transitions.
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  // ----------------------------------------------------------------------------
  // 1. DOM REFERENCES
  // ----------------------------------------------------------------------------
  const glassCard = document.getElementById('glass-card');
  const typewriterTitle = document.getElementById('typewriter-title');
  const formSection = document.querySelector('.form-section');

  const registerForm = document.getElementById('register-form');
  const regFullname = document.getElementById('reg-fullname');
  const regUsername = document.getElementById('reg-username');
  const regEmail = document.getElementById('reg-email');
  const regPassword = document.getElementById('reg-password');
  const regConfirm = document.getElementById('reg-confirm');

  const regEyeToggle1 = document.getElementById('reg-eye-toggle-1');
  const regEyeToggle2 = document.getElementById('reg-eye-toggle-2');

  const regGroupFullname = document.getElementById('reg-group-fullname');
  const regGroupUsername = document.getElementById('reg-group-username');
  const regGroupEmail = document.getElementById('reg-group-email');
  const regGroupPassword = document.getElementById('reg-group-password');
  const regGroupConfirm = document.getElementById('reg-group-confirm');

  const regFullnameError = document.getElementById('reg-fullname-error');
  const regUsernameError = document.getElementById('reg-username-error');
  const regEmailError = document.getElementById('reg-email-error');
  const regPasswordError = document.getElementById('reg-password-error');
  const regConfirmError = document.getElementById('reg-confirm-error');

  const seg1 = document.getElementById('seg-1');
  const seg2 = document.getElementById('seg-2');
  const seg3 = document.getElementById('seg-3');
  const seg4 = document.getElementById('seg-4');
  const strengthLabel = document.getElementById('strength-label');

  const systemAlert = document.getElementById('system-alert');
  const alertIcon = document.getElementById('alert-icon');
  const alertMsg = document.getElementById('alert-msg');
  const linkBackLogin = document.getElementById('link-back-login');

  let isPass1Revealed = false;
  let isPass2Revealed = false;
  let isSubmitting = false;

  // ----------------------------------------------------------------------------
  // 2. TYPEWRITER EFFECT
  // ----------------------------------------------------------------------------
  const titleText = 'CREATE ACCOUNT';
  let charIdx = 0;

  function typeTitle() {
    if (typewriterTitle && charIdx < titleText.length) {
      typewriterTitle.textContent += titleText.charAt(charIdx);
      charIdx++;
      setTimeout(typeTitle, 80);
    }
  }
  typeTitle();

  // ----------------------------------------------------------------------------
  // 3. PAGE NAVIGATION & SMOOTH PANEL TRANSITION
  // ----------------------------------------------------------------------------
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

  if (linkBackLogin) {
    linkBackLogin.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(linkBackLogin.getAttribute('href'));
    });
  }

  // ----------------------------------------------------------------------------
  // 4. KEYPRESS PULSE & PASSWORD FOCUS LINKED TO 3D CANVAS
  // ----------------------------------------------------------------------------
  function bindCanvasKeyInteractions(inputEl) {
    if (!inputEl) return;
    const pulse = () => {
      if (window.threatNetwork && typeof window.threatNetwork.triggerKeyPulse === 'function') {
        window.threatNetwork.triggerKeyPulse();
      }
    };
    inputEl.addEventListener('keydown', pulse);
    inputEl.addEventListener('input', pulse);
  }

  [regFullname, regUsername, regEmail, regPassword, regConfirm].forEach(bindCanvasKeyInteractions);

  // Password focus highlights central lock icon
  function setupPasswordFocus(inputEl, toggleBtn, getRevealed, setRevealed) {
    if (!inputEl || !toggleBtn) return;

    inputEl.addEventListener('focus', () => {
      if (window.threatNetwork && typeof window.threatNetwork.setPasswordFocus === 'function') {
        window.threatNetwork.setPasswordFocus(true);
      }
    });

    inputEl.addEventListener('blur', () => {
      if (window.threatNetwork && typeof window.threatNetwork.setPasswordFocus === 'function') {
        window.threatNetwork.setPasswordFocus(false);
      }
    });

    toggleBtn.addEventListener('click', () => {
      const isRevealed = !getRevealed();
      setRevealed(isRevealed);
      if (isRevealed) {
        inputEl.type = 'text';
        toggleBtn.classList.add('is-revealed');
        toggleBtn.setAttribute('aria-label', 'Hide key');
      } else {
        inputEl.type = 'password';
        toggleBtn.classList.remove('is-revealed');
        toggleBtn.setAttribute('aria-label', 'Show key');
      }
    });
  }

  setupPasswordFocus(regPassword, regEyeToggle1, () => isPass1Revealed, (v) => isPass1Revealed = v);
  setupPasswordFocus(regConfirm, regEyeToggle2, () => isPass2Revealed, (v) => isPass2Revealed = v);

  // ----------------------------------------------------------------------------
  // 5. PASSWORD STRENGTH METER (MIN 8 CHARACTERS REQUIREMENT)
  // ----------------------------------------------------------------------------
  regPassword.addEventListener('input', () => {
    const val = regPassword.value;
    const segments = [seg1, seg2, seg3, seg4];
    segments.forEach((s) => (s.className = 'meter-segment'));

    if (val.length === 0) {
      strengthLabel.textContent = 'STRENGTH: WAITING';
      strengthLabel.style.color = 'var(--color-text-dim)';
      return;
    }

    if (val.length < 8) {
      seg1.classList.add('meter-weak');
      strengthLabel.textContent = 'STRENGTH: TOO SHORT (MIN 8)';
      strengthLabel.style.color = 'var(--cyber-red)';
      return;
    }

    let score = 0;
    if (val.length >= 8) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val) || val.length >= 12) score++;

    if (score <= 1) {
      seg1.classList.add('meter-weak');
      strengthLabel.textContent = 'STRENGTH: WEAK';
      strengthLabel.style.color = 'var(--cyber-red)';
    } else if (score === 2) {
      seg1.classList.add('meter-fair');
      seg2.classList.add('meter-fair');
      strengthLabel.textContent = 'STRENGTH: FAIR';
      strengthLabel.style.color = '#FFB300';
    } else if (score === 3) {
      seg1.classList.add('meter-strong');
      seg2.classList.add('meter-strong');
      seg3.classList.add('meter-strong');
      strengthLabel.textContent = 'STRENGTH: STRONG';
      strengthLabel.style.color = 'var(--neon-cyan)';
    } else {
      segments.forEach((s) => s.classList.add('meter-cyber'));
      strengthLabel.textContent = 'STRENGTH: CYBER-GRADE';
      strengthLabel.style.color = 'var(--neon-green)';
    }
  });

  // ----------------------------------------------------------------------------
  // 6. ERROR & ALERT SYSTEM
  // ----------------------------------------------------------------------------
  function setFieldError(groupEl, errorEl, message) {
    if (groupEl) groupEl.classList.add('has-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('active');
    }
  }

  function clearErrors() {
    [regGroupFullname, regGroupUsername, regGroupEmail, regGroupPassword, regGroupConfirm].forEach(
      (g) => g && g.classList.remove('has-error')
    );
    [regFullnameError, regUsernameError, regEmailError, regPasswordError, regConfirmError].forEach(
      (e) => {
        if (e) {
          e.textContent = '';
          e.classList.remove('active');
        }
      }
    );
  }

  function showAlert(messageHtml, isSuccess = false) {
    if (!systemAlert || !alertMsg) return;
    systemAlert.className = 'system-alert ' + (isSuccess ? 'success' : 'error');
    if (alertIcon) alertIcon.textContent = isSuccess ? '✓' : '!';
    alertMsg.innerHTML = messageHtml;
  }

  function hideAlert() {
    if (systemAlert) systemAlert.className = 'system-alert';
  }

  function triggerFailureReaction(msgHtml) {
    showAlert(msgHtml, false);

    // Card glitch shake
    if (glassCard) {
      glassCard.classList.remove('glitch-shake');
      void glassCard.offsetWidth;
      glassCard.classList.add('glitch-shake');
      setTimeout(() => {
        glassCard.classList.remove('glitch-shake');
      }, 550);
    }

    // Threat sphere red glitch flash
    if (window.threatNetwork && typeof window.threatNetwork.flashError === 'function') {
      window.threatNetwork.flashError();
    }
  }

  // Clear errors on field inputs
  [regFullname, regUsername, regEmail, regPassword, regConfirm].forEach((el) => {
    if (el) el.addEventListener('input', clearErrors);
  });

  // ----------------------------------------------------------------------------
  // 7. REGISTER FORM SUBMISSION & INLINE VALIDATION
  // ----------------------------------------------------------------------------
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    clearErrors();
    hideAlert();

    const fullnameVal = regFullname.value.trim();
    const usernameVal = regUsername.value.trim();
    const emailVal = regEmail.value.trim();
    const passwordVal = regPassword.value;
    const confirmVal = regConfirm.value;

    let hasError = false;

    // 1. Full name validation
    if (!fullnameVal) {
      setFieldError(regGroupFullname, regFullnameError, 'Full operator name is required.');
      hasError = true;
    } else if (fullnameVal.length < 2) {
      setFieldError(regGroupFullname, regFullnameError, 'Name must be at least 2 characters.');
      hasError = true;
    }

    // 2. Username validation
    if (!usernameVal) {
      setFieldError(regGroupUsername, regUsernameError, 'Agent codename is required.');
      hasError = true;
    } else if (usernameVal.length < 3) {
      setFieldError(regGroupUsername, regUsernameError, 'Codename must be at least 3 characters.');
      hasError = true;
    } else if (!/^[A-Za-z0-9_.-]+$/.test(usernameVal)) {
      setFieldError(regGroupUsername, regUsernameError, 'Only letters, numbers, dashes, and underscores allowed.');
      hasError = true;
    }

    // 3. Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailVal) {
      setFieldError(regGroupEmail, regEmailError, 'Communication relay (email) is required.');
      hasError = true;
    } else if (!emailRegex.test(emailVal)) {
      setFieldError(regGroupEmail, regEmailError, 'Enter a valid relay email (e.g., agent@domain.com).');
      hasError = true;
    }

    // 4. Password validation (min 8 characters)
    if (!passwordVal) {
      setFieldError(regGroupPassword, regPasswordError, 'Encryption key (password) is required.');
      hasError = true;
    } else if (passwordVal.length < 8) {
      setFieldError(regGroupPassword, regPasswordError, 'Encryption key must be at least 8 characters.');
      hasError = true;
    }

    // 5. Confirm password validation
    if (!confirmVal) {
      setFieldError(regGroupConfirm, regConfirmError, 'Confirm encryption key is required.');
      hasError = true;
    } else if (passwordVal !== confirmVal) {
      setFieldError(regGroupConfirm, regConfirmError, 'Encryption keys do not match.');
      hasError = true;
    }

    // Check duplicate username against existing accounts
    let storedUsers = [];
    try {
      const data = localStorage.getItem('cyber_simulator_users');
      if (data) storedUsers = JSON.parse(data);
    } catch (err) {
      storedUsers = [];
    }

    if (usernameVal.toLowerCase() === 'admin' || storedUsers.some(u => u.username && u.username.toLowerCase() === usernameVal.toLowerCase())) {
      setFieldError(regGroupUsername, regUsernameError, 'Codename already active in simulator registry.');
      hasError = true;
    }

    if (hasError) {
      triggerFailureReaction('ENROLLMENT HALTED: PLEASE RESOLVE VALIDATION CONFLICTS');
      return;
    }

    // --------------------------------------------------------------------------
    // 8. PERSIST USER IN LOCALSTORAGE (FRONTEND DEMO ONLY)
    // --------------------------------------------------------------------------
    // DEMO ONLY: Storing passwords in localStorage without hashing is for
    // demonstration purposes only. In a real production application, never
    // store raw passwords or handle credential storage insecurely on the client.
    isSubmitting = true;

    const newUser = {
      fullname: fullnameVal,
      username: usernameVal,
      email: emailVal,
      password: passwordVal, // DEMO ONLY: Plaintext for local client demo simulation
      enrolledAt: new Date().toISOString()
    };

    storedUsers.push(newUser);
    try {
      localStorage.setItem('cyber_simulator_users', JSON.stringify(storedUsers));
    } catch (err) {
      console.error('Failed to save to localStorage', err);
    }

    // Flash green on threat sphere
    if (window.threatNetwork && typeof window.threatNetwork.flashSuccess === 'function') {
      window.threatNetwork.flashSuccess();
    }

    showAlert(
      `CLEARANCE GRANTED // OPERATOR ${usernameVal.toUpperCase()} ENROLLED. REDIRECTING TO LOGIN...`,
      true
    );

    // Disable button during redirect
    const submitBtn = document.getElementById('btn-register-submit');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.querySelector('.btn-text').textContent = 'CLEARANCE GRANTED';
    }

    // Redirect to login page after 1.5s
    setTimeout(() => {
      navigateTo('index.html');
    }, 1500);
  });

  // ----------------------------------------------------------------------------
  // 9. BUTTON RIPPLE EFFECT
  // ----------------------------------------------------------------------------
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
});

