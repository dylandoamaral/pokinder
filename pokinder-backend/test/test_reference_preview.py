import json
from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlsplit

import pytest

from src.component.reference.reference_preview import MAX_HTML_BYTES, _fetch, fetch_reference_preview

FANDOM_PAGE = "https://among-us.fandom.com/wiki/Characters"
THUMBNAIL = "https://static.wikia.nocookie.net/among-us-wiki/images/characters.gif"
BULBAPEDIA_PAGE = "https://bulbapedia.bulbagarden.net/wiki/Rayquaza_(Pok%C3%A9mon)"
BULBAPEDIA_THUMBNAIL = (
    "https://archives.bulbagarden.net/media/upload/thumb/8/80/0384Rayquaza.png/300px-0384Rayquaza.png"
)


def api_response(image=THUMBNAIL):
    return (
        "application/json",
        json.dumps({"query": {"pages": [{"thumbnail": {"source": image}}]}}).encode(),
        "",
    )


def test_fandom_falls_back_to_public_api_when_page_is_blocked():
    with patch(
        "src.component.reference.reference_preview._fetch", side_effect=[ValueError("HTTP 403"), api_response()]
    ) as fetch:
        assert fetch_reference_preview(FANDOM_PAGE) == THUMBNAIL

    api_url = urlsplit(fetch.call_args_list[1].args[0])
    assert api_url.hostname == "among-us.fandom.com"
    assert api_url.path == "/api.php"
    assert parse_qs(api_url.query)["titles"] == ["Characters"]


def test_fandom_falls_back_when_page_image_is_blocked():
    page = ("text/html", b'<meta property="og:image" content="https://example.com/image.jpg">', FANDOM_PAGE)
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[page, ValueError("HTTP 403"), api_response()],
    ):
        assert fetch_reference_preview(FANDOM_PAGE) == THUMBNAIL


def test_fandom_rejects_untrusted_thumbnail():
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[ValueError("HTTP 403"), api_response("https://example.com/image.png")],
    ):
        assert fetch_reference_preview(FANDOM_PAGE) is None


def test_non_fandom_does_not_use_api_and_existing_image_is_preserved():
    with patch("src.component.reference.reference_preview._fetch", return_value=("image/png", b"image", "")) as fetch:
        assert fetch_reference_preview("https://example.com/image.png") == "data:image/png;base64,aW1hZ2U="
        assert fetch.call_count == 1

    with patch("src.component.reference.reference_preview._fetch", side_effect=ValueError("HTTP 403")) as fetch:
        assert fetch_reference_preview("https://fandom.com.example.com/wiki/Characters") is None
        assert fetch.call_count == 1


def test_invalid_fandom_api_response_is_unavailable():
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[ValueError("HTTP 403"), ("application/json", b'{"query": []}', "")],
    ):
        assert fetch_reference_preview(FANDOM_PAGE) is None


def test_bulbapedia_falls_back_to_public_api_when_page_is_blocked():
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[ValueError("HTTP 403"), api_response(BULBAPEDIA_THUMBNAIL)],
    ) as fetch:
        assert fetch_reference_preview(BULBAPEDIA_PAGE) == BULBAPEDIA_THUMBNAIL

    api_url = urlsplit(fetch.call_args_list[1].args[0])
    assert api_url.hostname == "bulbapedia.bulbagarden.net"
    assert api_url.path == "/w/api.php"
    assert parse_qs(api_url.query)["titles"] == ["Rayquaza_(Pokémon)"]


def test_bulbapedia_falls_back_when_page_image_is_blocked():
    page = ("text/html", b'<meta property="og:image" content="https://example.com/image.png">', BULBAPEDIA_PAGE)
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[page, ValueError("HTTP 403"), api_response(BULBAPEDIA_THUMBNAIL)],
    ):
        assert fetch_reference_preview(BULBAPEDIA_PAGE) == BULBAPEDIA_THUMBNAIL


@pytest.mark.parametrize(
    "image",
    ["https://example.com/image.png", "http://archives.bulbagarden.net/image.png"],
)
def test_bulbapedia_rejects_untrusted_thumbnail(image):
    with patch(
        "src.component.reference.reference_preview._fetch",
        side_effect=[ValueError("HTTP 403"), api_response(image)],
    ):
        assert fetch_reference_preview(BULBAPEDIA_PAGE) is None


def test_bulbapedia_fallback_rejects_spoofed_host():
    with patch("src.component.reference.reference_preview._fetch", side_effect=ValueError("HTTP 403")) as fetch:
        assert fetch_reference_preview("https://bulbapedia.bulbagarden.net.example.com/wiki/Rayquaza") is None
        assert fetch.call_count == 1


def test_large_html_uses_bounded_prefix_to_find_preview():
    page = b'<meta property="og:image" content="http://example.com/image.png">' + b" " * MAX_HTML_BYTES
    page_response = MagicMock(status=200)
    page_response.getheader.return_value = "text/html"
    page_response.read.return_value = page[: MAX_HTML_BYTES + 1]
    image_response = MagicMock(status=200)
    image_response.getheader.return_value = "image/png"
    image_response.read.return_value = b"image"
    page_connection = MagicMock()
    page_connection.getresponse.return_value = page_response
    image_connection = MagicMock()
    image_connection.getresponse.return_value = image_response
    address = (2, 1, 6, "", ("1.1.1.1", 80))

    with (
        patch("src.component.reference.reference_preview.socket.getaddrinfo", return_value=[address]),
        patch("src.component.reference.reference_preview.socket.socket"),
        patch(
            "src.component.reference.reference_preview.http.client.HTTPConnection",
            side_effect=[page_connection, image_connection],
        ),
    ):
        assert fetch_reference_preview("http://example.com/page") == "data:image/png;base64,aW1hZ2U="
        page_response.read.assert_called_once_with(MAX_HTML_BYTES + 1)


def test_large_non_html_response_is_rejected():
    response = MagicMock(status=200)
    response.getheader.return_value = "image/png"
    response.read.return_value = b"x" * 11
    connection = MagicMock()
    connection.getresponse.return_value = response
    address = (2, 1, 6, "", ("1.1.1.1", 80))

    with (
        patch("src.component.reference.reference_preview.socket.getaddrinfo", return_value=[address]),
        patch("src.component.reference.reference_preview.socket.socket"),
        patch("src.component.reference.reference_preview.http.client.HTTPConnection", return_value=connection),
        pytest.raises(ValueError, match="too large"),
    ):
        _fetch("http://example.com/image.png", 10)
