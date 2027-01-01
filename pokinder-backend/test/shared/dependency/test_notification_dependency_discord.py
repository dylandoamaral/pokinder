from unittest.mock import MagicMock

import pytest
import requests

from src.shared.dependency.notification_dependency_discord import (
    NotificationDependencyDiscord,
)
from src.utils.env import retrieve_discord_url


def build_response(status_code: int) -> requests.Response:
    response = requests.Response()
    response.status_code = status_code
    return response


@pytest.mark.parametrize(
    ("post", "expected_log"),
    [
        (MagicMock(side_effect=requests.ConnectionError(retrieve_discord_url())), "ConnectionError"),
        (MagicMock(side_effect=requests.Timeout(retrieve_discord_url())), "Timeout"),
        (MagicMock(return_value=build_response(404)), "404"),
    ],
)
def test_failure_is_logged_without_the_webhook_url(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, post: MagicMock, expected_log: str
) -> None:
    monkeypatch.setattr(requests, "post", post)

    NotificationDependencyDiscord().send_notification({"content": "Milestone"})

    assert expected_log in caplog.text
    assert retrieve_discord_url() not in caplog.text


def test_success_is_not_logged(monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    monkeypatch.setattr(requests, "post", MagicMock(return_value=build_response(204)))

    NotificationDependencyDiscord().send_notification({"content": "Milestone"})

    assert caplog.text == ""
