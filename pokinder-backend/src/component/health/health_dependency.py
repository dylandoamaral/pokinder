from typing import Protocol, runtime_checkable


@runtime_checkable
class HealthDependency(Protocol):
    async def is_healthy(self) -> bool:
        pass
