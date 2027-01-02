from uuid import UUID

from sqlalchemy import CTE, ColumnElement, Select, and_, distinct, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account.account_table import Account
from src.component.explore.explore_model import (
    ExploreHistory,
    ExplorePokedex,
    ExplorePokedexFusion,
    ExploreRanking,
    ExploreReference,
    ExploreReferenceCount,
)
from src.component.fusion import FusionDenormalized
from src.component.fusion_reference import FusionReference
from src.component.reference import Reference
from src.component.reference_family.reference_family_table import ReferenceFamily
from src.component.reference_proposal import ReferenceProposal
from src.component.vote import Vote, VoteType
from src.data.pokemon_families import pokemon_families

from .explore_dependency import ExploreDependency


class ExploreDependencyPostgres(ExploreDependency):
    def __init__(self, session: AsyncSession):
        self.session = session

    def __filter_fusion(
        self,
        query: Select,
        head_name_or_category: str | None,
        body_name_or_category: str | None,
        creator_name: str | None,
    ) -> Select:
        if head_name_or_category is not None and head_name_or_category != "All":
            if head_name_or_category in pokemon_families:
                query = query.filter(FusionDenormalized.head_families.contains([{"name": head_name_or_category}]))
            else:
                query = query.filter(FusionDenormalized.head_name == head_name_or_category)
        if body_name_or_category is not None and body_name_or_category != "All":
            if body_name_or_category in pokemon_families:
                query = query.filter(FusionDenormalized.body_families.contains([{"name": body_name_or_category}]))
            else:
                query = query.filter(FusionDenormalized.body_name == body_name_or_category)

        if creator_name is not None and creator_name != "All":
            query = query.filter(FusionDenormalized.creators.contains([{"name": creator_name}]))

        return query

    def __filter_reference(
        self,
        query: Select,
        reference_family_name: str | None,
        reference_name: str | None,
    ) -> Select:
        if reference_family_name is not None and reference_family_name != "All":
            query = query.filter(ReferenceFamily.name == reference_family_name)

        if reference_name is not None and reference_name != "All":
            # NOTE: "Mario" also matches its variants such as "Mario Kart", but not "Marionette".
            is_variant = Reference.name.startswith(f"{reference_name} ", autoescape=True)
            query = query.filter(or_(Reference.name == reference_name, is_variant))

        return query

    def __filter_fusion_by_reference(
        self,
        query: Select,
        reference_family_name: str | None,
        reference_name: str | None,
    ) -> Select:
        """Keep the fusions linked to at least one reference matching all the filters."""
        if reference_family_name in (None, "All") and reference_name in (None, "All"):
            return query

        # NOTE: read the links rather than FusionDenormalized.references, like the reference mode, to always agree with it.
        fusion_ids = (
            select(FusionReference.c.fusion_id)
            .join(Reference, FusionReference.c.reference_id == Reference.id)
            .join(Reference.family)
        )
        fusion_ids = self.__filter_reference(fusion_ids, reference_family_name, reference_name)

        return query.filter(FusionDenormalized.id.in_(fusion_ids))

    async def count_history(
        self,
        account_id: UUID,
        vote_types: list[VoteType] | None = None,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> int:
        query = select(distinct(Vote.fusion_id)).join(FusionDenormalized, Vote.fusion_id == FusionDenormalized.id)

        if vote_types is not None:
            query = query.filter(Vote.vote_type.in_(vote_types))
        else:
            return 0

        query = query.filter(Vote.account_id == account_id)

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        count = select(func.count()).select_from(query.subquery())

        return await self.session.scalar(count)

    async def list_history(
        self,
        account_id: UUID,
        limit: int,
        offset: int = 0,
        vote_types: list[VoteType] | None = None,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExploreHistory]:
        query = select(
            FusionDenormalized.id,
            FusionDenormalized.path,
            FusionDenormalized.is_removed,
            FusionDenormalized.head_name,
            FusionDenormalized.head_name_separator_index,
            FusionDenormalized.body_name,
            FusionDenormalized.body_name_separator_index,
            FusionDenormalized.references,
            Vote.vote_type,
            Vote.created_at,
        ).join(FusionDenormalized, Vote.fusion_id == FusionDenormalized.id)

        if vote_types is not None:
            query = query.filter(Vote.vote_type.in_(vote_types))
        else:
            return []

        query = query.filter(Vote.account_id == account_id)

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        query = (
            query.order_by(Vote.created_at.desc())
            .offset(offset)
            .limit(limit)
            .distinct(
                Vote.created_at,
                Vote.fusion_id,
            )
        )

        result = await self.session.execute(query)
        instances = result.all()

        objects = []

        for instance in instances:
            objects.append(
                ExploreHistory(
                    fusion_id=instance[0],
                    fusion_path=instance[1],
                    fusion_is_removed=instance[2],
                    fusion_head_name=instance[3],
                    fusion_head_name_separator_index=instance[4],
                    fusion_body_name=instance[5],
                    fusion_body_name_separator_index=instance[6],
                    fusion_references=instance[7],
                    vote_type=instance[8],
                    vote_created_at=instance[9],
                )
            )

        return objects

    async def count_fusion(
        self,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> int:
        query = select(func.count()).select_from(FusionDenormalized)

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        return await self.session.scalar(query)

    async def list_ranking(
        self,
        limit: int,
        offset: int = 0,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExploreRanking]:
        query = select(
            FusionDenormalized.id,
            FusionDenormalized.path,
            FusionDenormalized.is_removed,
            FusionDenormalized.head_name,
            FusionDenormalized.head_name_separator_index,
            FusionDenormalized.body_name,
            FusionDenormalized.body_name_separator_index,
            FusionDenormalized.references,
            FusionDenormalized.vote_rank,
            FusionDenormalized.vote_score,
            FusionDenormalized.vote_count,
        ).order_by(FusionDenormalized.vote_rank)

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        query = query.offset(offset).limit(limit)

        result = await self.session.execute(query)
        instances = result.all()

        objects = []

        for instance in instances:
            objects.append(
                ExploreRanking(
                    fusion_id=instance[0],
                    fusion_path=instance[1],
                    fusion_is_removed=instance[2],
                    fusion_head_name=instance[3],
                    fusion_head_name_separator_index=instance[4],
                    fusion_body_name=instance[5],
                    fusion_body_name_separator_index=instance[6],
                    fusion_references=instance[7],
                    fusion_rank=instance[8],
                    fusion_score=instance[9],
                    fusion_vote_count=instance[10],
                )
            )

        return objects

    def __filter_unlocked(self, query: Select, account_id: UUID, is_unlocked: bool | None) -> Select:
        """A fusion is unlocked when the account voted for it."""
        query = query.outerjoin(Vote, and_(FusionDenormalized.id == Vote.fusion_id, Vote.account_id == account_id))

        if is_unlocked is None:
            return query

        return query.filter(Vote.fusion_id.is_not(None) if is_unlocked else Vote.fusion_id.is_(None))

    async def count_pokedex(
        self,
        account_id: UUID,
        is_unlocked: bool | None = None,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> int:
        query = select(func.count()).select_from(FusionDenormalized)

        query = self.__filter_unlocked(query, account_id, is_unlocked)
        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        return await self.session.scalar(query)

    async def list_pokedex(
        self,
        account_id: UUID,
        limit: int,
        offset: int = 0,
        is_unlocked: bool | None = None,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExplorePokedex]:
        query = (
            select(
                FusionDenormalized.id,
                FusionDenormalized.path,
                FusionDenormalized.is_removed,
                FusionDenormalized.head_name,
                FusionDenormalized.head_name_separator_index,
                FusionDenormalized.head_type_1,
                FusionDenormalized.head_type_2,
                FusionDenormalized.head_weight,
                FusionDenormalized.head_height,
                FusionDenormalized.body_name,
                FusionDenormalized.body_name_separator_index,
                FusionDenormalized.body_type_1,
                FusionDenormalized.body_type_2,
                FusionDenormalized.body_weight,
                FusionDenormalized.body_height,
                FusionDenormalized.references,
                Vote.fusion_id.is_not(None),
            )
            .select_from(FusionDenormalized)
            .order_by(
                FusionDenormalized.head_pokedex_id,
                FusionDenormalized.body_pokedex_id,
                FusionDenormalized.path,
                FusionDenormalized.id,
            )
        )

        query = self.__filter_unlocked(query, account_id, is_unlocked)
        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_fusion_by_reference(query, reference_family_name, reference_name)

        query = query.offset(offset).limit(limit)

        result = await self.session.execute(query)
        instances = result.all()

        objects = []

        for instance in instances:
            has_voted = instance[16]
            fusion_information = ExplorePokedexFusion(
                fusion_path=instance[1],
                fusion_is_removed=instance[2],
                fusion_head_name=instance[3],
                fusion_head_name_separator_index=instance[4],
                fusion_head_type_1=instance[5],
                fusion_head_type_2=instance[6],
                fusion_head_weight=instance[7],
                fusion_head_height=instance[8],
                fusion_body_name=instance[9],
                fusion_body_name_separator_index=instance[10],
                fusion_body_type_1=instance[11],
                fusion_body_type_2=instance[12],
                fusion_body_weight=instance[13],
                fusion_body_height=instance[14],
                fusion_references=instance[15],
            )

            objects.append(
                ExplorePokedex(
                    fusion_id=instance[0],
                    fusion_information=fusion_information if has_voted else None,
                    has_voted=has_voted,
                )
            )

        return objects

    async def count_references(
        self,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExploreReferenceCount]:
        query = (
            select(ReferenceFamily.name, func.count())
            .select_from(FusionReference)
            .join(FusionDenormalized, FusionReference.c.fusion_id == FusionDenormalized.id)
            .join(Reference, FusionReference.c.reference_id == Reference.id)
            .join(Reference.family)
            .group_by(ReferenceFamily.name)
            .order_by(ReferenceFamily.name)
        )

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        query = self.__filter_reference(query, reference_family_name, reference_name)

        results = await self.session.execute(query)
        return [ExploreReferenceCount(result[0], result[1]) for result in results]

    def __select_reference_links(
        self,
        head_name_or_category: str | None,
        body_name_or_category: str | None,
        reference_family_name: str | None,
        reference_name: str | None,
        creator_name: str | None,
    ) -> Select:
        query = (
            select(
                FusionReference.c.fusion_id,
                FusionReference.c.reference_id,
                FusionReference.c.reference_proposal_id,
                ReferenceFamily.name.label("reference_family_name"),
            )
            .select_from(FusionReference)
            .join(FusionDenormalized, FusionReference.c.fusion_id == FusionDenormalized.id)
            .join(Reference, FusionReference.c.reference_id == Reference.id)
            .join(Reference.family)
        )

        query = self.__filter_fusion(query, head_name_or_category, body_name_or_category, creator_name)
        return self.__filter_reference(query, reference_family_name, reference_name)

    def __order_references(self, query: Select, reference_family_name: ColumnElement[str]) -> Select:
        return query.order_by(
            reference_family_name,
            Reference.name,
            FusionDenormalized.head_pokedex_id,
            FusionDenormalized.body_pokedex_id,
            FusionDenormalized.path,
            FusionDenormalized.id,
        )

    def __select_references(self, links: CTE) -> Select:
        query = (
            select(
                FusionDenormalized.id,
                FusionDenormalized.path,
                FusionDenormalized.is_removed,
                FusionDenormalized.head_name,
                FusionDenormalized.head_name_separator_index,
                FusionDenormalized.body_name,
                FusionDenormalized.body_name_separator_index,
                FusionDenormalized.references,
                Reference.name,
                Reference.source,
                Account.username,
            )
            .select_from(links)
            .join(FusionDenormalized, links.c.fusion_id == FusionDenormalized.id)
            .join(Reference, links.c.reference_id == Reference.id)
            .join(ReferenceProposal, ReferenceProposal.id == links.c.reference_proposal_id)
            .join(Account, Account.id == ReferenceProposal.proposer_id)
        )

        return self.__order_references(query, links.c.reference_family_name)

    async def __fetch_references(self, query: Select) -> list[ExploreReference]:
        result = await self.session.execute(query)
        instances = result.all()

        objects = []

        for instance in instances:
            objects.append(
                ExploreReference(
                    fusion_id=instance[0],
                    fusion_path=instance[1],
                    fusion_is_removed=instance[2],
                    fusion_head_name=instance[3],
                    fusion_head_name_separator_index=instance[4],
                    fusion_body_name=instance[5],
                    fusion_body_name_separator_index=instance[6],
                    fusion_references=instance[7],
                    reference_name=instance[8],
                    reference_link=instance[9],
                    reference_proposer_name=instance[10],
                )
            )

        return objects

    async def list_references(
        self,
        limit: int,
        offset: int = 0,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExploreReference]:
        # NOTE: select the families of the page from the links only, to read and sort just the cards of this page.
        links = self.__select_reference_links(
            head_name_or_category,
            body_name_or_category,
            reference_family_name,
            reference_name,
            creator_name,
        ).cte()

        reference_family_names = (
            select(links.c.reference_family_name)
            .group_by(links.c.reference_family_name)
            .order_by(links.c.reference_family_name)
            .offset(offset)
            .limit(limit)
        )

        query = self.__select_references(links).filter(links.c.reference_family_name.in_(reference_family_names))

        return await self.__fetch_references(query)

    async def list_reference_cards(
        self,
        limit: int,
        offset: int = 0,
        head_name_or_category: str | None = None,
        body_name_or_category: str | None = None,
        reference_family_name: str | None = None,
        reference_name: str | None = None,
        creator_name: str | None = None,
    ) -> list[ExploreReference]:
        # NOTE: select the page from the links only, to avoid sorting all the columns of all the cards.
        links = self.__select_reference_links(
            head_name_or_category,
            body_name_or_category,
            reference_family_name,
            reference_name,
            creator_name,
        )
        links = self.__order_references(links, ReferenceFamily.name).offset(offset).limit(limit).cte()

        return await self.__fetch_references(self.__select_references(links))


def use_explore_dependency_postgres(db_session: AsyncSession) -> ExploreDependency:
    return ExploreDependencyPostgres(db_session)
