from litestar import Controller, get
from litestar.exceptions import ServiceUnavailableException

from .health_dependency import HealthDependency


class HealthController(Controller):
    path = "/health"
    include_in_schema = False

    @get(path="/")
    async def check(self, health_dependency: HealthDependency) -> None:
        if not await health_dependency.is_healthy():
            raise ServiceUnavailableException()
