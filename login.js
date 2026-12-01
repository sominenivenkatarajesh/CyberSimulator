/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - LOGIN CONTROLLER (login.js)
 * Handles authentication, demo + localStorage lookup, and page transitions
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  // ----------------------------------------------------------------------------
  // 1. DOM REFERENCES
  // ----------------------------------------------------------------------------
  const glassCard = document.getElementById('glass-card');
  const typewriterTitle = document.getElementById('typewriter-title');
  const formSection = document.querySelector('.form-section');

  const loginForm = document.getElementById('login-form');
  const loginUsername = document.getElementById('login-username');
  const loginPassword = document.getElementById('login-password');
  const loginEyeToggle = document.getElementById('login-eye-toggle');

  const loginGroupUser = document.getElementById('login-group-username');
  const loginGroupPass = document.getElementById('login-group-password');
  const loginUsernameError = document.getElementById('login-username-error');
  const loginPasswordError = document.getElementById('login-password-error');

  const systemAlert = document.getElementById('system-alert');
  const alertIcon = document.getElementById('alert-icon');
  const alertMsg = document.getElementById('alert-msg');

  const linkForgotKey = document.getElementById('link-forgot-key');
  const linkCreateAccount = document.getElementById('link-create-account');

  const simLoaderCard = document.getElementById('simulation-loading-view');
  const simProgressBar = document.getElementById('sim-progress-bar');
  const simLogText = document.getElementById('sim-log-text');

  let isPasswordRevealed = false;
  let isAccessGranted = false;

  // ----------------------------------------------------------------------------
  // 2. TYPEWRITER EFFECT
  // ----------------------------------------------------------------------------
  const titleText = 'SYSTEM ACCESS';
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

  if (linkCreateAccount) {
    linkCreateAccount.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(linkCreateAccount.getAttribute('href'));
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

  bindCanvasKeyInteractions(loginUsername);
  bindCanvasKeyInteractions(loginPassword);

  if (loginPassword && loginEyeToggle) {
    loginPassword.addEventListener('focus', () => {
      if (isAccessGranted) return;
      if (window.threatNetwork && typeof window.threatNetwork.setPasswordFocus === 'function') {
        window.threatNetwork.setPasswordFocus(true);
      }
    });

    loginPassword.addEventListener('blur', () => {
      if (window.threatNetwork && typeof window.threatNetwork.setPasswordFocus === 'function') {
        window.threatNetwork.setPasswordFocus(false);
      }
    });

    loginEyeToggle.addEventListener('click', () => {
      isPasswordRevealed = !isPasswordRevealed;
      if (isPasswordRevealed) {
        loginPassword.type = 'text';
        loginEyeToggle.classList.add('is-revealed');
        loginEyeToggle.setAttribute('aria-label', 'Hide access key');
      } else {
        loginPassword.type = 'password';
        loginEyeToggle.classList.remove('is-revealed');
        loginEyeToggle.setAttribute('aria-label', 'Show access key');
      }
    });
  }

  // ----------------------------------------------------------------------------
  // 5. ERROR & ALERT SYSTEM
  // ----------------------------------------------------------------------------
  function setFieldError(groupEl, errorEl, message) {
    if (groupEl) groupEl.classList.add('has-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('active');
    }
  }

  function clearErrors() {
    [loginGroupUser, loginGroupPass].forEach(g => g && g.classList.remove('has-error'));
    [loginUsernameError, loginPasswordError].forEach(e => {
      if (e) {
        e.textContent = '';
        e.classList.remove('active');
      }
    });
  }

  function showAlert(messageHtml, isSuccess = false) {
    if (!systemAlert || !alertMsg) return;
    systemAlert.className = 'system-alert ' + (isSuccess ? 'success' : 'error');
    if (alertIcon) alertIcon.textContent = isSuccess ? '✓' : '!';
    alertMsg.innerHTML = messageHtml;

    // Bind click if the message contains an alert-link
    const alertLink = alertMsg.querySelector('.alert-link');
    if (alertLink) {
      alertLink.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(alertLink.getAttribute('href'));
      });
    }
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

  // Clear errors on typing
  if (loginUsername) loginUsername.addEventListener('input', clearErrors);
  if (loginPassword) loginPassword.addEventListener('input', clearErrors);

  // Forgot password handler
  if (linkForgotKey) {
    linkForgotKey.addEventListener('click', (e) => {
      e.preventDefault();
      showAlert('RECOVERY DISPATCH: Use demo credentials <code>admin</code> / <code>cyber123</code> or create a new account.', false);
    });
  }

  // ----------------------------------------------------------------------------
  // 6. LOGIN FORM SUBMISSION & VALIDATION LOGIC
  // ----------------------------------------------------------------------------
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isAccessGranted) return;

    clearErrors();
    hideAlert();

    const usernameVal = loginUsername.value.trim();
    const passwordVal = loginPassword.value;

    let hasError = false;

    if (!usernameVal) {
      setFieldError(loginGroupUser, loginUsernameError, 'Agent ID / Username is required.');
      hasError = true;
    }

    if (!passwordVal) {
      setFieldError(loginGroupPass, loginPasswordError, 'Access Key / Password is required.');
      hasError = true;
    }

    if (hasError) {
      triggerFailureReaction('AUTHENTICATION REJECTED: REQUIRED FIELDS MISSING');
      return;
    }

    // 1. Fetch registered users from localStorage (demo only storage)
    let storedUsers = [];
    try {
      const data = localStorage.getItem('cyber_simulator_users');
      if (data) storedUsers = JSON.parse(data);
    } catch (err) {
      storedUsers = [];
    }

    // 2. Check if username exists (admin or in localStorage)
    const isAdminUser = usernameVal.toLowerCase() === 'admin';
    const foundUser = storedUsers.find(
      (u) => u.username && u.username.toLowerCase() === usernameVal.toLowerCase()
    );

    // Case 1: Username not found
    if (!isAdminUser && !foundUser) {
      setFieldError(loginGroupUser, loginUsernameError, 'Account not found.');
      triggerFailureReaction(
        'Account not found. <a href="register.html" class="alert-link">Create a new account.</a>'
      );
      if (linkCreateAccount) {
        linkCreateAccount.style.animation = 'cursorBlink 0.8s 3';
      }
      return;
    }

    // Case 2: Username found - verify password
    let passwordMatched = false;
    let authenticatedUser = null;

    if (isAdminUser) {
      if (passwordVal === 'cyber123') {
        passwordMatched = true;
        authenticatedUser = { username: 'admin', fullname: 'System Administrator' };
      }
    } else if (foundUser) {
      if (foundUser.password === passwordVal) {
        passwordMatched = true;
        authenticatedUser = foundUser;
      }
    }

    if (!passwordMatched) {
      setFieldError(loginGroupPass, loginPasswordError, 'Invalid access key / password.');
      triggerFailureReaction('ACCESS DENIED: INVALID AGENT CREDENTIALS');
      return;
    }

    // Case 3: Authentication Success!
    handleLoginSuccess(authenticatedUser);
  });

  // ----------------------------------------------------------------------------
  // 7. SUCCESSFUL LOGIN -> ANIMATION -> REDIRECT TO DASHBOARD
  // ----------------------------------------------------------------------------
  function handleLoginSuccess(user) {
    isAccessGranted = true;

    // Save active session
    try {
      const sessData = JSON.stringify({
        username: user.username,
        fullname: user.fullname || user.username,
        avatar: user.avatar || ''
      });
      sessionStorage.setItem('cyber_active_user', sessData);
      localStorage.setItem('cyber_active_user', sessData);
    } catch (e) { }

    showAlert(`ACCESS GRANTED // WELCOME AGENT ${user.username.toUpperCase()}`, true);

    // Expand sphere green
    if (window.threatNetwork && typeof window.threatNetwork.flashSuccess === 'function') {
      window.threatNetwork.flashSuccess();
    }

    // Switch view to simulation loader
    loginForm.style.display = 'none';
    if (simLoaderCard) {
      simLoaderCard.classList.add('active');
    }

    let progress = 0;
    const progressSteps = [
      { at: 25, text: 'Bypassing hypervisor sandbox telemetry...' },
      { at: 55, text: 'Mounting virtual containment network zone...' },
      { at: 85, text: 'Establishing secure cryptographic tunnel...' },
      { at: 100, text: 'CLEARANCE CONFIRMED. ENTERING MALWARE LAB...' }
    ];

    const timer = setInterval(() => {
      progress += 5;
      if (simProgressBar) {
        simProgressBar.style.width = `${progress}%`;
      }

      const match = progressSteps.find((s) => s.at === progress);
      if (match && simLogText) {
        simLogText.textContent = match.text;
      }

      if (progress >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          navigateTo('dashboard.html');
        }, 300);
      }
    }, 45);
  }

  // ----------------------------------------------------------------------------
  // 8. BUTTON RIPPLE EFFECT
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

