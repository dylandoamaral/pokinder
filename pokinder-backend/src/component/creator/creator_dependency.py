from typing import Protocol, runtime_checkable


@runtime_checkable
class CreatorDependency(Protocol):
    async def list_names(self) -> list[str]:
        pass
