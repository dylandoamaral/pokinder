import logging

import requests

from src.utils.env import retrieve_discord_url

from .notification_dependency import NotificationDependency

TIMEOUT_IN_SECONDS = 10

logger = logging.getLogger(__name__)


class NotificationDependencyDiscord(NotificationDependency):
    def send_notification(self, json: dict) -> None:
        webhook_url = retrieve_discord_url()

        try:
            response = requests.post(webhook_url, json=json, timeout=TIMEOUT_IN_SECONDS)
        except requests.RequestException as exception:
            # NOTE: the message of the exception is not logged because it contains the webhook url, which is a secret.
            logger.error("The Discord notification could not be sent: %s", type(exception).__name__)
            return

        if not response.ok:
            logger.error("The Discord notification was rejected with the status %s", response.status_code)


def use_notification_dependency_discord() -> NotificationDependency:
    return NotificationDependencyDiscord()
