/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - MAILER UTILITY (mailer.js)
 * Gmail SMTP transport via Nodemailer.
 * Reads credentials strictly from process.env. NEVER logs or hardcodes secrets.
 * ==============================================================================
 */

const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD
      }
    });
  }
  return transporter;
}

/**
 * Dispatch an email message
 * @param {string} to Recipient email address
 * @param {string} subject Email subject line
 * @param {string} html Rendered HTML content (dark cyber theme, inline CSS)
 * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
 */
async function sendMail(to, subject, html) {
  try {
    const fromAddress = process.env.EMAIL_FROM || `Cyber Malware Simulator <${process.env.EMAIL_USER}>`;
    const mailOptions = {
      from: fromAddress,
      to,
      subject,
      html
    };

    const transport = getTransporter();
    const info = await transport.sendMail(mailOptions);
    console.log(`[MAILER] Message dispatched successfully to ${to}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    // Log only a short, sanitized error message. NEVER log credentials or options.
    const sanitizedMsg = error && error.message ? error.message : 'Unknown mailer error';
    console.error(`[MAILER] Transmission error: ${sanitizedMsg}`);
    return { success: false, error: 'Failed to dispatch email' };
  }
}

module.exports = {
  sendMail,
  getTransporter
};
