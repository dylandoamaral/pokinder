import importlib
from unittest.mock import patch

import pytest
from litestar import Litestar
from litestar.config.response_cache import ResponseCacheConfig
from litestar.di import Provide
from litestar.stores.memory import MemoryStore
from litestar.testing import TestClient

import src.component.reference.reference_controller as controller

REFERENCE_ID = "12345678-1234-4234-8234-123456789012"


class ReferenceDependency:
    async def preview_sources(self, reference_ids):
        return [(reference_ids[0], "https://en.wikipedia.org/wiki/Crocodile")]

    async def list(self, *args, **kwargs):
        return []

    async def insert(self, *args, **kwargs):
        raise NotImplementedError


async def provide_reference():
    return ReferenceDependency()


@pytest.mark.parametrize("debug,expected_fetches", [("1", 2), ("0", 1), (None, 1)])
def test_preview_response_cache_respects_debug_mode(monkeypatch, debug, expected_fetches):
    try:
        with monkeypatch.context() as context:
            if debug is None:
                context.delenv("LITESTAR_DEBUG", raising=False)
            else:
                context.setenv("LITESTAR_DEBUG", debug)
            importlib.reload(controller)
            app = Litestar(
                route_handlers=[controller.ReferenceController],
                dependencies={"reference_dependency": Provide(provide_reference)},
                stores={"cache": MemoryStore()},
                response_cache_config=ResponseCacheConfig(store="cache"),
            )
            with (
                patch.object(
                    controller, "fetch_reference_preview", side_effect=[None, "data:image/png;base64,abc"]
                ) as fetch,
                TestClient(app=app) as client,
            ):
                first = client.get(f"/reference/previews?reference_ids={REFERENCE_ID}")
                second = client.get(f"/reference/previews?reference_ids={REFERENCE_ID}")
            assert first.status_code == second.status_code == 200
            assert first.json()[REFERENCE_ID] is None
            assert second.json()[REFERENCE_ID] == ("data:image/png;base64,abc" if debug == "1" else None)
            assert fetch.call_count == expected_fetches
    finally:
        importlib.reload(controller)
