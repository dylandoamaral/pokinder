from litestar.stores.redis import RedisStore


class CounterStore(RedisStore):
    """Redis store able to update integers atomically, so that simultaneous requests don't overwrite each other."""

    async def get_counter(self, key: str) -> int | None:
        value = await self.get(key)
        return int(value) if value is not None else None

    async def initialize_counter(self, key: str, value: int) -> bool:
        """Return False, without changing the counter, when it already exists."""
        return bool(await self._redis.set(self._make_key(key), value, nx=True))

    async def increment_counter(self, key: str) -> int:
        return await self._redis.incr(self._make_key(key))
