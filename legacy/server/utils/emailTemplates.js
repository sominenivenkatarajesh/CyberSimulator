/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - EMAIL TEMPLATES (emailTemplates.js)
 * Clean dark cyber style (#050810, #00e5ff, #00ff9c, #ff2e63), 100% inline CSS.
 * Compatible with Gmail, Outlook, Apple Mail and modern mobile email clients.
 * ==============================================================================
 */

/**
 * Generates the Welcome Email HTML template
 * @param {string} fullName Operator full name
 * @param {string} username Operator codename / username
 * @param {string} email Operator email address
 * @param {string} clientOrigin Front-end origin URL for the login CTA
 * @returns {string} Fully styled HTML email
 */
function getWelcomeEmailHtml(fullName, username, email, clientOrigin) {
  const loginUrl = (clientOrigin || 'http://localhost:5000').replace(/\/$/, '') + '/index.html';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Cyber Malware Simulator</title>
</head>
<body style="margin: 0; padding: 0; background-color: #050810; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, monospace, sans-serif; color: #d8e5f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #050810; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 580px; background-color: #080e1a; border: 1px solid rgba(0, 229, 255, 0.35); border-radius: 12px; box-shadow: 0 0 30px rgba(0, 229, 255, 0.12); overflow: hidden;">
          
          <!-- Top Cyber Neon Accent Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #00e5ff, #00ff9c); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="padding: 32px 36px 20px 36px; text-align: center; border-bottom: 1px solid rgba(0, 229, 255, 0.15);">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 3px; color: #00ff9c; text-transform: uppercase; margin-bottom: 8px;">
                SECURITY CLEARANCE LEVEL 1 // ENROLLED
              </div>
              <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #00e5ff; text-transform: uppercase;">
                CYBER MALWARE SIMULATOR
              </h1>
              <p style="margin: 6px 0 0 0; font-size: 13px; color: #7f99b8; letter-spacing: 1px;">
                Train. Detect. Contain.
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 36px;">
              <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #ffffff;">
                Welcome, ${escapeHtml(fullName)}
              </h2>
              
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #b8cde4;">
                Your tactical operator profile has been successfully provisioned inside the Cyber Malware Simulation training grid. You now have authorized access to execute interactive malware containment labs and analyze simulated threat telemetry.
              </p>

              <!-- Credentials Box (NO PASSWORD) -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #04070e; border: 1px solid rgba(0, 255, 156, 0.3); border-radius: 8px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.5px; color: #00ff9c; margin-bottom: 8px;">
                      SECURITY CREDENTIAL RECORD
                    </div>
                    <div style="font-size: 13px; color: #b8cde4; margin-bottom: 6px;">
                      <span style="color: #7f99b8;">Operator Codename:</span> 
                      <strong style="color: #ffffff; font-family: monospace;">${escapeHtml(username)}</strong>
                    </div>
                    <div style="font-size: 13px; color: #b8cde4;">
                      <span style="color: #7f99b8;">Communication Relay:</span> 
                      <strong style="color: #ffffff; font-family: monospace;">${escapeHtml(email)}</strong>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Login CTA Button -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
                <tr>
                  <td align="center">
                    <a href="${loginUrl}" target="_blank" style="display: inline-block; background-color: #00e5ff; color: #050810; font-weight: 800; font-size: 13px; letter-spacing: 2px; text-decoration: none; text-transform: uppercase; padding: 14px 32px; border-radius: 6px; box-shadow: 0 0 16px rgba(0, 229, 255, 0.45);">
                      Log In to Simulator &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Security Notice -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: rgba(255, 46, 99, 0.08); border-left: 3px solid #ff2e63; border-radius: 0 6px 6px 0;">
                <tr>
                  <td style="padding: 12px 16px; font-size: 12px; line-height: 1.5; color: #fca5b5;">
                    <strong style="color: #ff2e63;">SECURITY DIRECTIVE:</strong> Never share your access key with anyone. We will never ask for it by email.
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="padding: 20px 36px; text-align: center; border-top: 1px solid rgba(0, 229, 255, 0.12); font-size: 11px; color: #586e88;">
              <p style="margin: 0 0 4px 0;">
                Educational Malware Simulation Platform &bull; Safe Training Environment
              </p>
              <p style="margin: 0;">
                All malware and attack vectors are strictly simulated in safe sandboxed code.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generates the Password Reset 6-Digit OTP Email HTML template
 * @param {string} code 6-digit numeric OTP code
 * @returns {string} Fully styled HTML email
 */
function getForgotOtpEmailHtml(code) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Access Key Reset Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #050810; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, monospace, sans-serif; color: #d8e5f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #050810; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 580px; background-color: #080e1a; border: 1px solid rgba(0, 229, 255, 0.35); border-radius: 12px; box-shadow: 0 0 30px rgba(0, 229, 255, 0.12); overflow: hidden;">
          
          <!-- Top Cyber Neon Accent Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #ff2e63, #00e5ff); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="padding: 32px 36px 20px 36px; text-align: center; border-bottom: 1px solid rgba(0, 229, 255, 0.15);">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 3px; color: #ff2e63; text-transform: uppercase; margin-bottom: 8px;">
                CLEARANCE RECOVERY PROTOCOL
              </div>
              <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #00e5ff; text-transform: uppercase;">
                ACCESS KEY RESET CODE
              </h1>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 36px; text-align: center;">
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #b8cde4;">
                A request was initiated to reset your Cyber Malware Simulator access key. Use the 6-digit one-time authorization code below to complete verification:
              </p>

              <!-- 6-Digit Code Display Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto 24px auto;">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #03060c; border: 2px solid #00e5ff; border-radius: 8px; padding: 18px 36px; box-shadow: 0 0 24px rgba(0, 229, 255, 0.35);">
                      <span style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; letter-spacing: 12px; color: #00e5ff; display: inline-block; margin-left: 12px;">
                        ${escapeHtml(code)}
                      </span>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Expiry & Warning Note -->
              <p style="margin: 0 0 16px 0; font-size: 13px; font-weight: 600; color: #00ff9c;">
                This code expires in 10 minutes. If you did not request it, ignore this email.
              </p>

              <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #7f99b8;">
                Your existing access key remains safe and unchanged.
              </p>
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="padding: 20px 36px; text-align: center; border-top: 1px solid rgba(0, 229, 255, 0.12); font-size: 11px; color: #586e88;">
              <p style="margin: 0;">
                Cyber Malware Simulator &bull; Automated Security Protocol &bull; Do not reply to this email
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generates the Password Changed Confirmation Email HTML template
 * @returns {string} Fully styled HTML email
 */
function getPasswordChangedEmailHtml() {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your password was changed</title>
</head>
<body style="margin: 0; padding: 0; background-color: #050810; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, monospace, sans-serif; color: #d8e5f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #050810; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 580px; background-color: #080e1a; border: 1px solid rgba(0, 255, 156, 0.35); border-radius: 12px; box-shadow: 0 0 30px rgba(0, 255, 156, 0.12); overflow: hidden;">
          
          <!-- Top Cyber Neon Accent Line -->
          <tr>
            <td height="4" style="background: #00ff9c; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="padding: 32px 36px 20px 36px; text-align: center; border-bottom: 1px solid rgba(0, 255, 156, 0.15);">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 3px; color: #00ff9c; text-transform: uppercase; margin-bottom: 8px;">
                SECURITY STATUS NOTIFICATION
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 2px; color: #ffffff; text-transform: uppercase;">
                ACCESS KEY MODIFIED
              </h1>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 36px;">
              <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #b8cde4;">
                This notification confirms that your access key for the <strong style="color: #00e5ff;">Cyber Malware Simulator</strong> was successfully changed.
              </p>
              
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: rgba(0, 255, 156, 0.08); border-left: 3px solid #00ff9c; border-radius: 0 6px 6px 0; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 12px 16px; font-size: 12px; line-height: 1.5; color: #a3f7c8;">
                    <strong>CONFIRMATION:</strong> All previous OTP verification sessions have been revoked. Your new encryption key is active immediately.
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #7f99b8;">
                If you did not make this change, please contact your security administrator immediately to lock your account.
              </p>
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td style="padding: 20px 36px; text-align: center; border-top: 1px solid rgba(0, 255, 156, 0.12); font-size: 11px; color: #586e88;">
              <p style="margin: 0;">
                Cyber Malware Simulator &bull; Automated Security Protocol
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generates the Profile Password Change 6-Digit OTP Email HTML template
 * @param {string} code 6-digit numeric OTP code
 * @returns {string} Fully styled HTML email
 */
function getProfilePasswordOtpEmailHtml(code) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your password change code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #050810; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, monospace, sans-serif; color: #d8e5f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #050810; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 580px; background-color: #080e1a; border: 1px solid rgba(0, 229, 255, 0.35); border-radius: 12px; box-shadow: 0 0 30px rgba(0, 229, 255, 0.12); overflow: hidden;">
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #7928ca, #00e5ff); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding: 32px 36px 20px 36px; text-align: center; border-bottom: 1px solid rgba(0, 229, 255, 0.15);">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 3px; color: #a855f7; text-transform: uppercase; margin-bottom: 8px;">
                SECURITY VERIFICATION // PASSWORD ROTATION
              </div>
              <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #00e5ff; text-transform: uppercase;">
                ONE-TIME VERIFICATION CODE
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 36px; text-align: center;">
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #b8cde4;">
                A request was made from your operator dashboard to change your password. Use the 6-digit verification code below to authorize this rotation:
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto 24px auto;">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #03060c; border: 2px solid #a855f7; border-radius: 8px; padding: 18px 36px; box-shadow: 0 0 24px rgba(168, 85, 247, 0.35);">
                      <span style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; letter-spacing: 12px; color: #c084fc; display: inline-block; margin-left: 12px;">
                        ${escapeHtml(code)}
                      </span>
                    </div>
                  </td>
                </tr>
              </table>
              <p style="margin: 0 0 16px 0; font-size: 14px; font-weight: 700; color: #00ff9c; letter-spacing: 0.5px;">
                Valid for 5 minutes
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: rgba(255, 46, 99, 0.08); border-left: 3px solid #ff2e63; border-radius: 0 6px 6px 0; margin-top: 20px;">
                <tr>
                  <td style="padding: 12px 16px; font-size: 12px; line-height: 1.5; color: #fca5b5; text-align: left;">
                    <strong style="color: #ff2e63;">SECURITY ALERT:</strong> If this was not you, ignore this email and change your password.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 36px; text-align: center; border-top: 1px solid rgba(0, 229, 255, 0.12); font-size: 11px; color: #586e88;">
              <p style="margin: 0;">
                Cyber Malware Simulator &bull; Automated Security Protocol &bull; Do not reply to this email
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  getWelcomeEmailHtml,
  getForgotOtpEmailHtml,
  getProfilePasswordOtpEmailHtml,
  getPasswordChangedEmailHtml
};
