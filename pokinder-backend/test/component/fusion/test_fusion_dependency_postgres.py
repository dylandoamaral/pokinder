from test.utils.factory import Factory
from uuid import uuid4

import pytest
from sqlalchemy import TableSample, tablesample
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.fusion import FusionDenormalized, fusion_dependency_postgres
from src.component.fusion.fusion_dependency_postgres import FusionDependencyPostgres


@pytest.fixture(autouse=True)
def sample_all_fusions(monkeypatch: pytest.MonkeyPatch) -> None:
    """The draw reads a random 5% of the fusions, which would make the tests random too."""

    def sample_all(table: type[FusionDenormalized], _: float) -> TableSample:
        return tablesample(table, 100)

    monkeypatch.setattr(fusion_dependency_postgres, "tablesample", sample_all)


async def test_draw_ignores_fusions_already_voted_by_the_account(session: AsyncSession, factory: Factory) -> None:
    account_id = uuid4()
    voted_fusion = await factory.create_fusion()
    fusion_voted_by_someone_else = await factory.create_fusion()
    await factory.create_vote(account_id, voted_fusion)
    await factory.create_vote(uuid4(), fusion_voted_by_someone_else)
    await factory.refresh_fusions()

    fusions = await FusionDependencyPostgres(session).draw(account_id, 10)

    assert [fusion.id for fusion in fusions] == [fusion_voted_by_someone_else.id]


async def test_draw_ignores_hidden_fusions(session: AsyncSession, factory: Factory) -> None:
    await factory.create_fusion(is_hidden=True)
    await factory.refresh_fusions()

    assert await FusionDependencyPostgres(session).draw(uuid4(), 10) == []


async def test_draw_returns_the_least_voted_fusions_first(session: AsyncSession, factory: Factory) -> None:
    await factory.create_fusion(vote_count=10)
    never_voted_fusion = await factory.create_fusion(vote_count=0)
    rarely_voted_fusion = await factory.create_fusion(vote_count=1)
    await factory.refresh_fusions()

    fusions = await FusionDependencyPostgres(session).draw(uuid4(), 2)

    assert [fusion.id for fusion in fusions] == [never_voted_fusion.id, rarely_voted_fusion.id]
