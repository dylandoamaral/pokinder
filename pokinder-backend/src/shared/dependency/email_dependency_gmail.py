import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from src.utils.env import retrieve_gmail_email, retrieve_gmail_password

from .email_dependency import EmailDependency

TIMEOUT_IN_SECONDS = 10

logger = logging.getLogger(__name__)


class EmailDependencyGmail(EmailDependency):
    def send_email(self, subject: str, to: str, body: str) -> None:
        email = retrieve_gmail_email()
        password = retrieve_gmail_password()

        message = MIMEMultipart()
        message["From"] = f"Pokinder <{email}>"
        message["To"] = to
        message["Subject"] = subject
        message.attach(MIMEText(body, "html", "utf-8"))

        try:
            with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=TIMEOUT_IN_SECONDS) as smtpserver:
                smtpserver.login(email, password)
                smtpserver.sendmail(email, to, message.as_string())
        except (smtplib.SMTPException, OSError) as exception:
            # NOTE: the message of the exception is not logged because it can contain the email of the user.
            logger.error("The email '%s' could not be sent: %s", subject, type(exception).__name__)


def use_email_dependency_gmail() -> EmailDependency:
    return EmailDependencyGmail()
