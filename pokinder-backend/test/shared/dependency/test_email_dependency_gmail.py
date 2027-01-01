import smtplib
from unittest.mock import MagicMock

import pytest

from src.shared.dependency.email_dependency_gmail import EmailDependencyGmail

RECIPIENT = "red@pokinder.test"


def test_email_is_sent_to_the_recipient(monkeypatch: pytest.MonkeyPatch) -> None:
    smtp = MagicMock()
    monkeypatch.setattr(smtplib, "SMTP_SSL", smtp)

    EmailDependencyGmail().send_email("Subject", RECIPIENT, "Body")

    _, recipient, _ = smtp.return_value.__enter__.return_value.sendmail.call_args.args
    assert recipient == RECIPIENT
    assert smtp.call_args.kwargs["timeout"] > 0


@pytest.mark.parametrize("error", [TimeoutError(), smtplib.SMTPRecipientsRefused({RECIPIENT: (550, b"Unknown")})])
def test_failure_is_logged_without_the_recipient(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, error: Exception
) -> None:
    monkeypatch.setattr(smtplib, "SMTP_SSL", MagicMock(side_effect=error))

    EmailDependencyGmail().send_email("Subject", RECIPIENT, "Body")

    assert type(error).__name__ in caplog.text
    assert RECIPIENT not in caplog.text
