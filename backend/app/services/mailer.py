import html
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.config import EMAIL_USER, EMAIL_APP_PASSWORD, EMAIL_FROM, FRONTEND_ORIGIN

def send_email(to_email, subject, body_text, html_body=None, email_type='transactional'):
    """
    Sends an email strictly to `to_email` (never defaulted to EMAIL_USER).
    From = EMAIL_FROM (company account), To = user's email address.
    """
    recipient = (to_email or '').strip()
    if not recipient or '@' not in recipient:
        print(f"[MAILER] Aborted send: invalid recipient for type={email_type}")
        return False

    print(f"Email queued: type={email_type} to={recipient}")

    sender = EMAIL_FROM or EMAIL_USER
    if EMAIL_USER and EMAIL_APP_PASSWORD:
        try:
            if html_body:
                msg = MIMEMultipart('alternative')
                msg.attach(MIMEText(body_text, 'plain', 'utf-8'))
                msg.attach(MIMEText(html_body, 'html', 'utf-8'))
            else:
                msg = MIMEText(body_text, 'plain', 'utf-8')

            msg['Subject'] = subject
            msg['From'] = sender
            msg['To'] = recipient

            with smtplib.SMTP_SSL('smtp.gmail.com', 465, timeout=15) as server:
                server.login(EMAIL_USER, EMAIL_APP_PASSWORD)
                server.sendmail(EMAIL_USER, [recipient], msg.as_string())
            print(f"[MAILER] Dispatched email: type={email_type} to={recipient}")
            return True
        except Exception as e:
            print(f"[MAILER] Notice sending email ({type(e).__name__}).")
            return False

    print(f"[MAILER SIMULATOR] type={email_type} from={sender} to={recipient} subject={subject}")
    return True


def build_welcome_email(fullname: str, email: str, username: str):
    """
    Builds the dark cyber-themed HTML Welcome email (no password included).
    """
    safe_name = html.escape(fullname or username)
    safe_email = html.escape(email)
    safe_username = html.escape(username)
    login_url = f"{FRONTEND_ORIGIN.rstrip('/')}/login"

    subject = "Welcome to Cyber Malware Simulator"

    plain_text = (
        f"Welcome, {fullname or username}\n\n"
        f"Your Cyber Malware Simulator account is ready.\n\n"
        f"Your login details:\n"
        f"Email: {email}\n"
        f"Username: {username}\n\n"
        f"Log In: {login_url}\n\n"
        f"For your security, we never include your password in email. "
        f"If you forget it, use 'Forgot password' on the login page.\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{subject}</title></head>
<body style="margin:0;padding:0;background-color:#050810;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#E0E6ED;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#050810;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#070C18;border:1px solid #00e5ff;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid rgba(0,229,255,0.2);background-color:#0A121E;">
              <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#00ff9c;font-weight:700;">CYBER MALWARE SIMULATOR</div>
              <h1 style="margin:8px 0 0 0;font-size:22px;color:#FFFFFF;font-weight:800;">Welcome, {safe_name}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#E0E6ED;">
              <p style="margin:0 0 18px 0;color:#8899A6;">
                Your isolated cyber-defence training account has been provisioned and is ready for deployment.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#050810;border:1px solid rgba(0,229,255,0.25);border-radius:10px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 18px;font-family:Consolas,'Courier New',monospace;font-size:13px;">
                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#00e5ff;margin-bottom:8px;font-weight:700;">Your Login Details</div>
                    <div style="margin-bottom:6px;"><span style="color:#8899A6;">Email:</span> <strong style="color:#FFFFFF;">{safe_email}</strong></div>
                    <div><span style="color:#8899A6;">Username:</span> <strong style="color:#00ff9c;">{safe_username}</strong></div>
                  </td>
                </tr>
              </table>
              <div style="text-align:center;margin:24px 0;">
                <a href="{login_url}" style="display:inline-block;padding:12px 28px;background-color:#00ff9c;color:#050810;text-decoration:none;font-weight:800;font-size:13px;letter-spacing:1px;text-transform:uppercase;border-radius:8px;">Log In</a>
              </div>
              <p style="margin:18px 0 0 0;padding:12px 14px;background-color:#0A121E;border-left:3px solid #00e5ff;font-size:12px;color:#8899A6;">
                For your security, we never include your password in email. If you forget it, use <strong style="color:#FFFFFF;">'Forgot password'</strong> on the login page.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;color:#8899A6;text-align:center;">
              Cyber Malware Simulator &bull; Sandboxed Security Training Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    return subject, plain_text, html_body
