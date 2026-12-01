import base64
import http.client
import ipaddress
import json
import logging
import socket
import ssl
from urllib.parse import quote, unquote, urlencode, urljoin, urlsplit

from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

MAX_HTML_BYTES = 512 * 1024
MAX_IMAGE_BYTES = 512 * 1024
IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
HTML_TYPES = {"text/html", "application/xhtml+xml"}
REDIRECT_CODES = {301, 302, 303, 307, 308}


def _fetch(url: str, max_bytes: int) -> tuple[str, bytes, str]:
    for _ in range(4):
        parts = urlsplit(url)
        if parts.scheme not in {"http", "https"} or not parts.hostname or parts.username or parts.password:
            raise ValueError("Invalid preview URL")
        host = parts.hostname.encode("idna").decode("ascii")
        port = parts.port or (443 if parts.scheme == "https" else 80)
        if port != (443 if parts.scheme == "https" else 80):
            raise ValueError("Invalid preview port")
        addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        if not addresses or any(not ipaddress.ip_address(address[4][0]).is_global for address in addresses):
            raise ValueError("Preview URL does not resolve to a public address")

        target = quote(parts.path or "/", safe="/%:@!$&'()*+,;=-._~")
        if parts.query:
            target += "?" + quote(parts.query, safe="=&;%:@!$'()*+,/?-._~")

        last_error = None
        for family, socktype, proto, _, address in addresses[:4]:
            connection = http.client.HTTPConnection(host, port, timeout=5)
            try:
                sock = socket.socket(family, socktype, proto)
                try:
                    sock.settimeout(5)
                    sock.connect(address)
                    if parts.scheme == "https":
                        sock = ssl.create_default_context().wrap_socket(sock, server_hostname=host)
                    connection.sock = sock
                    connection.request(
                        "GET",
                        target,
                        headers={"Host": host, "User-Agent": "Pokinder/1.0", "Accept": "text/html,image/*"},
                    )
                    response = connection.getresponse()
                    if response.status in REDIRECT_CODES:
                        location = response.getheader("Location")
                        if not location:
                            raise ValueError("Preview redirect has no location")
                        url = urljoin(url, location)
                        break
                    if response.status != 200:
                        raise ValueError(f"Preview request returned HTTP {response.status}")
                    content_type = response.getheader("Content-Type", "").split(";", 1)[0].strip().lower()
                    content = response.read(max_bytes + 1)
                    if len(content) > max_bytes:
                        if content_type not in HTML_TYPES:
                            raise ValueError("Preview response is too large")
                        content = content[:max_bytes]
                    return content_type, content, url
                finally:
                    sock.close()
            except OSError as exc:
                last_error = exc
            finally:
                connection.close()
        else:
            raise OSError("Unable to connect to preview host") from last_error
    raise ValueError("Too many preview redirects")


def _wiki_preview(source: str) -> str | None:
    parts = urlsplit(source)
    if (
        parts.scheme != "https"
        or not parts.hostname
        or parts.username
        or parts.password
        or parts.port not in (None, 443)
        or not parts.path.startswith("/wiki/")
        or not parts.path[6:]
    ):
        return None

    if parts.hostname.endswith(".fandom.com"):
        api_path = "/api.php"
        image_host = "static.wikia.nocookie.net"
    elif parts.hostname == "bulbapedia.bulbagarden.net":
        api_path = "/w/api.php"
        image_host = "archives.bulbagarden.net"
    else:
        return None

    params = urlencode(
        {
            "action": "query",
            "titles": unquote(parts.path[6:]),
            "prop": "pageimages",
            "pithumbsize": 300,
            "format": "json",
            "formatversion": 2,
        }
    )
    content_type, content, _ = _fetch(f"https://{parts.hostname}{api_path}?{params}", MAX_HTML_BYTES)
    if content_type != "application/json":
        raise ValueError("Unsupported wiki API response type")
    data = json.loads(content)
    if not isinstance(data, dict) or not isinstance(data.get("query"), dict):
        raise ValueError("Invalid wiki API response")
    pages = data["query"].get("pages")
    if not isinstance(pages, list):
        raise ValueError("Invalid wiki API pages")
    for page in pages:
        if not isinstance(page, dict) or not isinstance(page.get("thumbnail"), dict):
            continue
        image = page["thumbnail"].get("source")
        if isinstance(image, str):
            image_parts = urlsplit(image)
            if (
                image_parts.scheme == "https"
                and image_parts.hostname == image_host
                and not image_parts.username
                and not image_parts.password
                and image_parts.port in (None, 443)
            ):
                return image
    return None


def fetch_reference_preview(source: str) -> str | None:
    try:
        content_type, content, page_url = _fetch(source, MAX_HTML_BYTES)
        if content_type in IMAGE_TYPES:
            image_type, image = content_type, content
        elif content_type in HTML_TYPES:
            soup = BeautifulSoup(content, "html.parser")
            tag = soup.find("meta", attrs={"property": "og:image"}) or soup.find(
                "meta", attrs={"name": "twitter:image"}
            )
            if tag is None or not tag.get("content"):
                raise ValueError("Preview page has no image")
            image_type, image, _ = _fetch(urljoin(page_url, tag["content"]), MAX_IMAGE_BYTES)
        else:
            raise ValueError("Unsupported preview page type")
        if image_type not in IMAGE_TYPES:
            raise ValueError("Unsupported preview image type")
        return f"data:{image_type};base64,{base64.b64encode(image).decode('ascii')}"
    except (OSError, http.client.HTTPException, UnicodeError, ValueError) as exc:
        logger.info("Reference preview unavailable: %s", exc)
    try:
        return _wiki_preview(source)
    except (OSError, http.client.HTTPException, UnicodeError, ValueError) as exc:
        logger.info("Wiki reference preview unavailable: %s", exc)
        return None
