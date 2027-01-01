from litestar import Controller, get
from litestar.config.response_cache import default_cache_key_builder

from .creator_dependency import CreatorDependency


class CreatorController(Controller):
    path = "/creator"

    @get(path="/", cache=3600, cache_key_builder=default_cache_key_builder)
    async def list_creator_names(self, creator_dependency: CreatorDependency) -> list[str]:
        return await creator_dependency.list_names()
