from unittest.mock import AsyncMock

import pytest
from litestar.stores.memory import MemoryStore

from src.utils.cache import Cache, ListCache
from src.utils.pydantic import BaseModel


class Model(BaseModel):
    name: str


# NOTE: the falsy values must be considered as cached too.
@pytest.mark.parametrize(
    ("method", "value"),
    [
        ("get_or_set_int", 3),
        ("get_or_set_int", 0),
        ("get_or_set_float", 0.5),
        ("get_or_set_float", 0.0),
        ("get_or_set_str", "Mew"),
        ("get_or_set_str", ""),
        ("get_or_set_dict", {"1": 2}),
        ("get_or_set_dict", {}),
    ],
)
async def test_value_is_computed_only_once(method: str, value: object) -> None:
    get_or_set = getattr(Cache(MemoryStore()), method)
    compute = AsyncMock(return_value=value)

    assert await get_or_set(key="key", compute=compute) == value
    assert await get_or_set(key="key", compute=compute) == value
    compute.assert_awaited_once()


async def test_model_is_computed_only_once() -> None:
    cache = Cache(MemoryStore())
    compute = AsyncMock(return_value=Model(name="Mew"))

    for _ in range(2):
        assert await cache.get_or_set_model(key="key", model=Model, compute=compute) == Model(name="Mew")
    compute.assert_awaited_once()


class Item(BaseModel):
    name: str


async def test_list_cache_never_serves_a_list_read_before_an_invalidation() -> None:
    store = MemoryStore()
    worker = ListCache(store, "items", Item)
    other_worker = ListCache(store, "items", Item)

    async def load_while_another_worker_writes() -> list[Item]:
        items = [Item(name="old")]
        await other_worker.invalidate()
        return items

    async def load() -> list[Item]:
        return [Item(name="new")]

    assert await worker.get_or_set("all", load_while_another_worker_writes) == [Item(name="old")]
    assert await worker.get_or_set("all", load) == [Item(name="new")]
    assert await other_worker.get_or_set("all", load_while_another_worker_writes) == [Item(name="new")]


async def test_list_cache_does_not_store_empty_lists() -> None:
    store = MemoryStore()

    async def load() -> list[Item]:
        return []

    assert await ListCache(store, "items", Item).get_or_set("unknown", load) == []
    assert store._store == {}
