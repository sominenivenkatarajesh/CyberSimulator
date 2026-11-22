import smtplib
from email.mime.text import MIMEText
from app.config import EMAIL_USER, EMAIL_APP_PASSWORD, EMAIL_FROM

def send_email(to_email, subject, body_text):
    if EMAIL_USER and EMAIL_APP_PASSWORD:
        try:
            msg = MIMEText(body_text, 'plain', 'utf-8')
            msg['Subject'] = subject
            msg['From'] = EMAIL_FROM or EMAIL_USER
            msg['To'] = to_email

            with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
                server.login(EMAIL_USER, EMAIL_APP_PASSWORD)
                server.sendmail(msg['From'], [to_email], msg.as_string())
            print(f"[MAILER] Dispatched email to {to_email}")
            return True
        except Exception as e:
            print(f"[MAILER] Notice sending email ({e}). Emitting dev dispatch.")
    print(f"[MAILER SIMULATOR] Email to: {to_email} | Subject: {subject} | Content: {body_text}")
    return True
