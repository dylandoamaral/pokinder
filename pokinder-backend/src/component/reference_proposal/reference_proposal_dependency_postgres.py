from datetime import UTC, datetime
from uuid import UUID

from litestar.exceptions import NotFoundException
from sqlalchemy import desc, insert, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from src.component.fusion.fusion_table import Fusion
from src.component.fusion_reference.fusion_reference_table import FusionReference
from src.component.reference.reference_table import Reference
from src.utils.exceptions import ConflictException

from .reference_proposal_dependency import ReferenceProposalDependency
from .reference_proposal_model import (
    ReferenceProposalAccept,
    ReferenceProposalAdd,
    ReferenceProposalRefuse,
)
from .reference_proposal_table import (
    ReferenceProposal,
    ReferenceProposalRepository,
    ReferenceProposalStatus,
)


class ReferenceProposalDependencyPostgres(ReferenceProposalDependency):
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = ReferenceProposalRepository(session=session)

    async def list(
        self,
        limit: int,
        offset: int = 0,
        proposer_id: UUID | None = None,
        statuses: list[ReferenceProposalStatus] | None = None,
        is_desc: bool = False,
    ) -> list[ReferenceProposal]:
        order_by_column = desc(ReferenceProposal.created_at) if is_desc else ReferenceProposal.created_at

        query = (
            select(ReferenceProposal)
            .options(joinedload(ReferenceProposal.fusion).joinedload(Fusion.references).joinedload(Reference.family))
            .order_by(order_by_column)
            .offset(offset)
            .limit(limit)
        )

        if proposer_id is not None:
            query = query.filter(ReferenceProposal.proposer_id == proposer_id)

        if statuses is not None:
            query = query.filter(ReferenceProposal.status.in_(statuses))

        result = await self.session.scalars(query)
        return result.unique().all()

    async def post(
        self,
        proposer_id: UUID,
        data: ReferenceProposalAdd,
    ) -> ReferenceProposal:
        proposal = ReferenceProposal(
            status=ReferenceProposalStatus.PENDING,
            proposer_id=proposer_id,
            fusion_id=data.fusions_id,
            reference_name=data.reference_name,
            reference_family_name=data.reference_family_name,
        )

        return await self.repository.upsert(proposal, auto_commit=True)

    async def check_proposal_pending(self, proposal_id: UUID) -> None:
        # NOTE: the row is locked until the next commit, so that two judgements can't both see it as pending.
        status = await self.session.scalar(
            select(ReferenceProposal.status).where(ReferenceProposal.id == proposal_id).with_for_update()
        )

        if status is None:
            raise NotFoundException()

        if status != ReferenceProposalStatus.PENDING:
            raise ConflictException(detail="PROPOSAL_ALREADY_JUDGED")

    async def refuse(
        self,
        judge_id: UUID,
        data: ReferenceProposalRefuse,
    ) -> None:
        await self.check_proposal_pending(data.reference_proposal_id)

        await self.session.execute(
            update(ReferenceProposal)
            .where(ReferenceProposal.id == data.reference_proposal_id)
            .values(
                judge_id=judge_id,
                judged_at=datetime.now(UTC),
                status=ReferenceProposalStatus.REFUSED,
                reason=data.reason,
            )
        )

        await self.session.flush()
        await self.session.commit()

    async def accept(
        self,
        judge_id: UUID,
        data: ReferenceProposalAccept,
    ) -> None:
        await self.check_proposal_pending(data.reference_proposal_id)

        await self.session.execute(
            update(ReferenceProposal)
            .where(ReferenceProposal.id == data.reference_proposal_id)
            .values(
                judge_id=judge_id,
                judged_at=datetime.now(UTC),
                status=ReferenceProposalStatus.VALIDATED,
            )
        )

        await self.session.execute(
            insert(FusionReference).values(
                fusion_id=data.fusion_id,
                reference_id=data.reference_id,
                reference_proposal_id=data.reference_proposal_id,
            )
        )

        await self.session.flush()
        await self.session.commit()


def use_reference_proposal_dependency_postgres(db_session: AsyncSession) -> ReferenceProposalDependency:
    return ReferenceProposalDependencyPostgres(db_session)
