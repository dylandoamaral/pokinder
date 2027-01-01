from litestar.stores.memory import MemoryStore

from src.utils.cache import ListCache
from src.utils.pydantic import BaseModel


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
