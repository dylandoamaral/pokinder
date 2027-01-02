from datetime import datetime
from decimal import Decimal
from uuid import UUID

from litestar import Request
from litestar.stores.base import Store
from sqlalchemy import (
    ColumnElement,
    FromClause,
    Row,
    Subquery,
    and_,
    case,
    desc,
    func,
    join,
    literal,
    select,
    tuple_,
)
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account.account_ranking_table import AccountRanking
from src.component.account.account_table import Account
from src.component.creator.creator_table import Creator
from src.component.fusion.fusion_denormalized_table import FusionDenormalized
from src.component.fusion.fusion_table import Fusion
from src.component.reference.reference_table import Reference
from src.component.reference_family.reference_family_table import ReferenceFamily
from src.component.reference_proposal.reference_proposal_table import (
    ReferenceProposal,
    ReferenceProposalStatus,
)
from src.component.vote import Vote
from src.component.vote.vote_model import VoteType
from src.shared.dependency.statistics_dependency import StatisticsDependency
from src.utils.cache import ONE_MINUTE, Cache

from .analytics_dependency import AnalyticsDependency
from .analytics_model import (
    Analytics,
    CommunityAnalytics,
    CreatorAnalytics,
    PokemonAnalytics,
    UserAnalytics,
)

COMMUNITY_KEY = "community_analytics"


class AnalyticsDependencyPostgres(AnalyticsDependency):
    def __init__(self, session: AsyncSession, store: Store, statistics_dependency: StatisticsDependency):
        self.session = session
        self.store = store
        self.cache = Cache(store)
        self.statistics_dependency = statistics_dependency

    async def __community_counts(self) -> Row:
        validated_proposals = select(ReferenceProposal.proposer_id).where(
            ReferenceProposal.status == ReferenceProposalStatus.VALIDATED
        )
        tables = {
            "account_count": AccountRanking,
            "fusion_count": FusionDenormalized,
            "creator_count": Creator,
            "reference_family_count": ReferenceFamily,
            "reference_count": Reference,
            "reference_proposer_count": validated_proposals.distinct().subquery(),
        }
        query = select(
            *(select(func.count()).select_from(table).scalar_subquery().label(name) for name, table in tables.items())
        )
        result = await self.session.execute(query)
        return result.one()

    async def __vote_type_count(self, maybe_account_id: UUID | None = None) -> dict[VoteType, int]:
        query = select(Vote.vote_type, func.count().label("count")).group_by(Vote.vote_type)
        if maybe_account_id:
            query = query.filter(Vote.account_id == maybe_account_id)
        result = await self.session.execute(query)
        counts = dict(result.all())
        return {vote_type: counts.get(vote_type, 0) for vote_type in VoteType}

    async def __calculate_average_score(self, vote_score_column, vote_count_column):
        total_score = func.sum(vote_score_column * vote_count_column)
        total_votes = func.sum(vote_count_column)

        average_expr = case((total_votes != 0, total_score / total_votes), else_=0)

        result = await self.session.execute(select(average_expr))
        return result.scalar_one()

    def __select_average_score(self, vote_score_column, vote_count_column):
        total_score = func.sum(vote_score_column * vote_count_column)
        total_votes = func.sum(vote_count_column)

        return func.round(case((total_votes != 0, total_score / total_votes), else_=0))

    def __select_bayesian_average_score(
        self, vote_score_column, vote_count_column, global_mean_score, smoothing_factor
    ):
        numerator = global_mean_score * smoothing_factor + func.sum(vote_score_column * vote_count_column)
        denominator = smoothing_factor + func.sum(vote_count_column)
        return numerator / denominator

    def __select_account_scores(self, account_id: UUID) -> Subquery:
        """Score of each fusion for an account, which votes at most once for a fusion."""
        score = case(*((Vote.vote_type == vote_type, vote_type.to_score()) for vote_type in VoteType))
        return (
            select(Vote.fusion_id, literal(1).label("count"), score.label("score"))
            .where(Vote.account_id == account_id)
            .subquery()
        )

    async def __favorite_pokemons(
        self,
        source: FromClause,
        vote_score_column: ColumnElement[int],
        vote_count_column: ColumnElement[int],
        global_mean_score: Decimal,
        smoothing_factor: int,
    ) -> tuple[PokemonAnalytics | None, PokemonAnalytics | None]:
        """Favorite head and favorite body, computed together to read the fusions only once."""
        head = (FusionDenormalized.head_name, FusionDenormalized.head_pokedex_id)
        body = (FusionDenormalized.body_name, FusionDenormalized.body_pokedex_id)
        # NOTE: grouping is 0 for the rows grouped by head and 1 for the rows grouped by body.
        is_body = func.grouping(FusionDenormalized.head_pokedex_id)

        query = (
            select(
                is_body,
                func.coalesce(FusionDenormalized.head_name, FusionDenormalized.body_name),
                func.coalesce(FusionDenormalized.head_pokedex_id, FusionDenormalized.body_pokedex_id),
                self.__select_average_score(vote_score_column, vote_count_column),
            )
            .select_from(source)
            .where(vote_count_column > 0)
            .group_by(func.grouping_sets(tuple_(*head), tuple_(*body)))
            .distinct(is_body)
            .order_by(
                is_body,
                self.__select_bayesian_average_score(
                    vote_score_column, vote_count_column, global_mean_score, smoothing_factor
                ).desc(),
            )
        )
        result = await self.session.execute(query)
        favorites = {
            bool(is_body): PokemonAnalytics(name=name, filename=pokedex_id, average_score=int(average_score))
            for is_body, name, pokedex_id, average_score in result
        }
        return favorites.get(False), favorites.get(True)

    async def __favorite_account_pokemons(
        self, account_id: UUID, global_mean_score: Decimal
    ) -> tuple[PokemonAnalytics | None, PokemonAnalytics | None]:
        scores = self.__select_account_scores(account_id)
        return await self.__favorite_pokemons(
            source=join(FusionDenormalized, scores, FusionDenormalized.id == scores.c.fusion_id),
            vote_score_column=scores.c.score,
            vote_count_column=scores.c.count,
            global_mean_score=global_mean_score,
            smoothing_factor=20,
        )

    async def __favorite_community_pokemons(self) -> tuple[PokemonAnalytics | None, PokemonAnalytics | None]:
        return await self.__favorite_pokemons(
            source=FusionDenormalized.__table__,
            vote_score_column=FusionDenormalized.vote_score,
            vote_count_column=FusionDenormalized.vote_count,
            global_mean_score=await self.__calculate_average_score(
                vote_score_column=FusionDenormalized.vote_score,
                vote_count_column=FusionDenormalized.vote_count,
            ),
            smoothing_factor=100,
        )

    async def __favorite_account_creator(self, account_id: UUID, global_mean_score: Decimal) -> CreatorAnalytics | None:
        scores = self.__select_account_scores(account_id)

        query = (
            select(
                Creator.id,
                Creator.name,
                self.__select_average_score(
                    vote_score_column=scores.c.score,
                    vote_count_column=scores.c.count,
                ),
                self.__select_bayesian_average_score(
                    vote_score_column=scores.c.score,
                    vote_count_column=scores.c.count,
                    global_mean_score=global_mean_score,
                    smoothing_factor=20,
                ).label("scores"),
            )
            .join(Fusion.creators)
            .join(scores, Fusion.id == scores.c.fusion_id)
            .where(Fusion.is_hidden.is_(False))
            .group_by(Creator.id, Creator.name)
            .order_by(desc("scores"))
            .limit(1)
        )
        result = await self.session.execute(query)
        information = result.one_or_none()
        if not information:
            return None
        creator_id = information[0]
        name = information[1]
        average_score = information[2]
        query = (
            select(Fusion.id)
            .join(scores, Fusion.id == scores.c.fusion_id)
            .where(and_(Fusion.creators.any(Creator.id == creator_id), Fusion.is_hidden.is_(False)))
            .order_by(scores.c.score.desc(), scores.c.count)
            .limit(1)
        )
        result = await self.session.execute(query)
        fusion_id = result.scalar()
        return CreatorAnalytics(
            name=name,
            filename=fusion_id,
            average_score=int(average_score),
        )

    async def __favorite_community_creator(self) -> CreatorAnalytics | None:
        global_mean_score = await self.__calculate_average_score(
            vote_score_column=Fusion.vote_score,
            vote_count_column=Fusion.vote_count,
        )

        query = (
            select(
                Creator.id,
                Creator.name,
                self.__select_average_score(
                    vote_score_column=Fusion.vote_score,
                    vote_count_column=Fusion.vote_count,
                ),
                self.__select_bayesian_average_score(
                    vote_score_column=Fusion.vote_score,
                    vote_count_column=Fusion.vote_count,
                    global_mean_score=global_mean_score,
                    smoothing_factor=100,
                ).label("scores"),
            )
            .join(Fusion.creators)
            .where(Fusion.is_hidden.is_(False))
            .group_by(Creator.id, Creator.name)
            .order_by(desc("scores"))
            .limit(1)
        )
        result = await self.session.execute(query)
        information = result.one_or_none()
        if not information:
            return None
        creator_id = information[0]
        name = information[1]
        average_score = information[2]
        query = (
            select(Fusion.id)
            .where(and_(Fusion.creators.any(Creator.id == creator_id), Fusion.is_hidden.is_(False)))
            .order_by(Fusion.vote_score.desc(), Fusion.vote_count.desc())
            .limit(1)
        )
        result = await self.session.execute(query)
        fusion_id = result.scalar()
        return CreatorAnalytics(
            name=name,
            filename=fusion_id,
            average_score=int(average_score),
        )

    async def __created_at(self, account_id) -> datetime | None:
        query = select(Account.created_at).filter(Account.id == account_id).limit(1)
        result = await self.session.execute(query)
        created_at = result.one_or_none()
        if created_at is None:
            return None
        return created_at[0]

    async def __rank(self, account_id) -> int | None:
        query = select(AccountRanking.rank).where(AccountRanking.id == account_id)
        result = await self.session.execute(query)
        rank = result.one_or_none()
        if rank is None:
            return None
        return rank[0]

    async def __reference_proposal_counts(self, account_id: UUID) -> Row:
        is_validated = ReferenceProposal.status == ReferenceProposalStatus.VALIDATED
        query = select(
            func.count().label("total"),
            func.count().filter(is_validated).label("validated"),
        ).where(ReferenceProposal.proposer_id == account_id)
        result = await self.session.execute(query)
        return result.one()

    async def __get_community(self) -> CommunityAnalytics:
        cached = await self.cache.get_model(COMMUNITY_KEY, CommunityAnalytics)
        if cached is not None:
            return cached

        counts = await self.__community_counts()
        vote_type_count = await self.__vote_type_count()
        favorite_pokemon_head, favorite_pokemon_body = await self.__favorite_community_pokemons()
        favorite_creator = await self.__favorite_community_creator()

        community = CommunityAnalytics(
            **counts._mapping,
            vote_count=sum(vote_type_count.values()),
            dislike_count=vote_type_count[VoteType.DISLIKED],
            favorite_count=vote_type_count[VoteType.FAVORITE],
            like_count=vote_type_count[VoteType.LIKED],
            favorite_pokemon_head=favorite_pokemon_head,
            favorite_pokemon_body=favorite_pokemon_body,
            favorite_creator=favorite_creator,
            reference_fusion_count=await self.statistics_dependency.get_total_reference(),
        )

        # NOTE: the favorites are only missing at the beginning, they must appear as soon as they exist.
        if None not in (favorite_pokemon_head, favorite_pokemon_body, favorite_creator):
            await self.cache.set_model(COMMUNITY_KEY, community, expires_in=10 * ONE_MINUTE)

        return community

    async def __get_user(self, account_id: UUID, account_count: int) -> UserAnalytics:
        vote_type_count = await self.__vote_type_count(account_id)
        vote_count = sum(vote_type_count.values())
        total_score = sum(vote_type.to_score() * count for vote_type, count in vote_type_count.items())
        global_mean_score = Decimal(total_score) / max(vote_count, 1)

        favorite_pokemon_head, favorite_pokemon_body = await self.__favorite_account_pokemons(
            account_id, global_mean_score
        )
        reference_proposal_counts = await self.__reference_proposal_counts(account_id)

        return UserAnalytics(
            rank=await self.__rank(account_id) or account_count,
            created_at=await self.__created_at(account_id),
            vote_count=vote_count,
            dislike_count=vote_type_count[VoteType.DISLIKED],
            favorite_count=vote_type_count[VoteType.FAVORITE],
            like_count=vote_type_count[VoteType.LIKED],
            favorite_pokemon_head=favorite_pokemon_head,
            favorite_pokemon_body=favorite_pokemon_body,
            favorite_creator=await self.__favorite_account_creator(account_id, global_mean_score),
            validated_reference_proposal_count=reference_proposal_counts.validated,
            reference_proposal_count=reference_proposal_counts.total,
        )

    async def get(self, account_id: UUID) -> list[Analytics]:
        community = await self.__get_community()
        return Analytics(community=community, user=await self.__get_user(account_id, community.account_count))


def use_analytics_dependency_postgres(
    db_session: AsyncSession,
    request: Request,
    statistics_dependency: StatisticsDependency,
) -> AnalyticsDependency:
    return AnalyticsDependencyPostgres(db_session, request.app.stores.get("statistics"), statistics_dependency)
