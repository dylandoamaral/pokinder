import re
from uuid import UUID

from litestar.exceptions import ClientException, NotFoundException
from sqlalchemy import and_, func, select, tablesample
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.pokemon.pokemon_table import Pokemon
from src.component.vote import Vote, VoteType

from .fusion_denormalized_table import FusionDenormalized
from .fusion_dependency import FusionDependency
from .fusion_model import FusionDetail, FusionDetailResult, FusionDraw
from .fusion_table import Fusion


class FusionDependencyPostgres(FusionDependency):
    def __init__(self, session: AsyncSession):
        self.session = session

    async def detail(
        self, account_id: UUID, head: str, body: str, variant: str, fusion_id: UUID | None
    ) -> FusionDetailResult:
        query = (
            select(FusionDenormalized, Vote.vote_type, Vote.created_at)
            .join(Fusion, Fusion.id == FusionDenormalized.id)
            .outerjoin(Vote, and_(Vote.fusion_id == FusionDenormalized.id, Vote.account_id == account_id))
            .where(
                FusionDenormalized.head_name == head,
                FusionDenormalized.body_name == body,
                Fusion.head_id == select(Pokemon.id).where(Pokemon.name == head).scalar_subquery(),
                Fusion.body_id == select(Pokemon.id).where(Pokemon.name == body).scalar_subquery(),
                Fusion.is_hidden.is_(False),
            )
            .order_by(FusionDenormalized.path, FusionDenormalized.id)
        )
        result = await self.session.execute(query)
        fusion_rows = result.all()
        vote_counts = {}
        if fusion_rows:
            vote_count_query = (
                select(
                    Vote.fusion_id,
                    func.count(Vote.fusion_id).filter(Vote.vote_type == VoteType.LIKED).label("like_count"),
                    func.count(Vote.fusion_id).filter(Vote.vote_type == VoteType.DISLIKED).label("dislike_count"),
                    func.count(Vote.fusion_id).filter(Vote.vote_type == VoteType.FAVORITE).label("favorite_count"),
                )
                .where(Vote.fusion_id.in_([fusion.id for fusion, _, _ in fusion_rows]))
                .group_by(Vote.fusion_id)
            )
            vote_count_result = await self.session.execute(vote_count_query)
            vote_counts = {
                fusion_id: {
                    "like_count": like_count,
                    "dislike_count": dislike_count,
                    "favorite_count": favorite_count,
                }
                for fusion_id, like_count, dislike_count, favorite_count in vote_count_result.all()
            }
        fusions = [
            FusionDetail(
                id=fusion.id,
                path=fusion.path,
                is_removed=fusion.is_removed,
                head_name=fusion.head_name,
                head_name_separator_index=fusion.head_name_separator_index,
                head_pokedex_id=fusion.head_pokedex_id,
                head_type_1=fusion.head_type_1,
                head_type_2=fusion.head_type_2,
                body_name=fusion.body_name,
                body_name_separator_index=fusion.body_name_separator_index,
                body_pokedex_id=fusion.body_pokedex_id,
                body_type_1=fusion.body_type_1,
                body_type_2=fusion.body_type_2,
                references=fusion.references,
                creators=fusion.creators,
                like_count=vote_counts.get(fusion.id, {}).get("like_count", 0),
                dislike_count=vote_counts.get(fusion.id, {}).get("dislike_count", 0),
                favorite_count=vote_counts.get(fusion.id, {}).get("favorite_count", 0),
                has_voted=vote_type is not None,
                vote_type=vote_type,
                vote_created_at=vote_created_at,
            )
            for fusion, vote_type, vote_created_at in fusion_rows
        ]
        matches = [
            fusion
            for fusion in fusions
            if re.fullmatch(r"0*[1-9][0-9]*\.0*[1-9][0-9]*" + re.escape(variant) + r"\$?", fusion.path)
            and (fusion.id == fusion_id if fusion_id is not None else not fusion.is_removed)
        ]
        if not matches:
            raise NotFoundException("Fusion not found")
        if len(matches) != 1:
            raise ClientException(status_code=409, detail="Fusion identity is ambiguous; provide an id")
        selected = matches[0]
        return FusionDetailResult(fusion=selected, variants=[fusion for fusion in fusions if fusion.id != selected.id])

    async def draw(self, account_id: UUID, limit: int) -> list[FusionDraw]:
        FusionDenormalizedSampled = tablesample(FusionDenormalized, 5)

        query = (
            select(
                FusionDenormalizedSampled.c.id,
                FusionDenormalizedSampled.c.path,
                FusionDenormalizedSampled.c.is_removed,
                FusionDenormalizedSampled.c.head_name,
                FusionDenormalizedSampled.c.head_name_separator_index,
                FusionDenormalizedSampled.c.head_type_1,
                FusionDenormalizedSampled.c.head_type_2,
                FusionDenormalizedSampled.c.head_pokedex_id,
                FusionDenormalizedSampled.c.body_name,
                FusionDenormalizedSampled.c.body_name_separator_index,
                FusionDenormalizedSampled.c.body_type_1,
                FusionDenormalizedSampled.c.body_type_2,
                FusionDenormalizedSampled.c.body_pokedex_id,
                FusionDenormalizedSampled.c.creators,
                FusionDenormalizedSampled.c.references,
            )
            .outerjoin(Vote, and_(FusionDenormalizedSampled.c.id == Vote.fusion_id, Vote.account_id == account_id))
            .filter(Vote.account_id.is_(None))
            .order_by(FusionDenormalizedSampled.c.vote_count, func.random())
            .limit(limit)
        )

        result = await self.session.execute(query)
        instances = result.all()

        objects = []

        for instance in instances:
            objects.append(
                FusionDraw(
                    id=instance[0],
                    path=instance[1],
                    is_removed=instance[2],
                    head_name=instance[3],
                    head_name_separator_index=instance[4],
                    head_type_1=instance[5],
                    head_type_2=instance[6],
                    head_pokedex_id=instance[7],
                    body_name=instance[8],
                    body_name_separator_index=instance[9],
                    body_type_1=instance[10],
                    body_type_2=instance[11],
                    body_pokedex_id=instance[12],
                    creators=instance[13],
                    references=instance[14],
                )
            )

        return objects


def use_fusion_dependency_postgres(db_session: AsyncSession) -> FusionDependency:
    return FusionDependencyPostgres(db_session)
