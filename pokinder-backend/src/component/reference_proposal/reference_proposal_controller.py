from uuid import UUID

from litestar import Controller, Response, get, post
from litestar.background_tasks import BackgroundTask

from src.component.reference.reference_dependency import ReferenceDependency
from src.component.reference.reference_model import ReferenceInsert
from src.component.reference_family.reference_family_dependency import (
    ReferenceFamilyDependency,
)
from src.component.reference_family.reference_family_model import ReferenceFamilyInsert
from src.security import Request
from src.security.guard import admin_only, registered_only
from src.shared.dependency.notification_dependency import NotificationDependency
from src.shared.dependency.statistics_dependency import StatisticsDependency
from src.utils.discord import render_milestone_total_with_image
from src.utils.env import retrieve_milestone_reference, retrieve_minio_endpoint
from src.utils.pagination import Limit, Offset

from .reference_proposal_dependency import ReferenceProposalDependency
from .reference_proposal_dto import DTO, ReturnDTO, ReturnDTOList
from .reference_proposal_model import (
    ReferenceProposalAccept,
    ReferenceProposalAcceptReference,
    ReferenceProposalAcceptReferenceFamily,
    ReferenceProposalAdd,
    ReferenceProposalRefuse,
)
from .reference_proposal_table import ReferenceProposal, ReferenceProposalStatus


class ReferenceProposalController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/reference_proposal"

    @get(path="/", return_dto=ReturnDTOList)
    async def list_reference_pruposals(
        self,
        reference_proposal_dependency: ReferenceProposalDependency,
        limit: Limit,
        offset: Offset = 0,
        proposer_id: UUID | None = None,
        statuses: list[ReferenceProposalStatus] | None = None,
        is_desc: bool = False,
    ) -> list[ReferenceProposal]:
        return await reference_proposal_dependency.list(
            limit,
            offset,
            proposer_id,
            statuses,
            is_desc,
        )

    @post(path="/", dto=None, guards=[registered_only], include_in_schema=False)
    async def post_reference_pruposal(
        self,
        request: Request,
        reference_proposal_dependency: ReferenceProposalDependency,
        data: ReferenceProposalAdd,
    ) -> ReferenceProposal:
        return await reference_proposal_dependency.post(
            request.user.id,
            data,
        )

    @post(path="/refuse", dto=None, guards=[admin_only], include_in_schema=False)
    async def refuse_reference_pruposal(
        self,
        request: Request,
        reference_proposal_dependency: ReferenceProposalDependency,
        data: ReferenceProposalRefuse,
    ) -> None:
        return await reference_proposal_dependency.refuse(request.user.id, data)

    async def __count_reference(
        self,
        fusion_id: UUID,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
    ) -> Response[None]:
        background = None
        total_reference = await statistics_dependency.add_total_reference()
        if total_reference % retrieve_milestone_reference() == 0:
            fusion_url = f"{retrieve_minio_endpoint()}/fusions/{fusion_id}.webp"
            background = BackgroundTask(
                notification_dependency.send_notification,
                render_milestone_total_with_image(
                    total_reference,
                    "references",
                    fusion_url,
                ),
            )

        return Response(None, background=background)

    @post(path="/accept", dto=None, guards=[admin_only], include_in_schema=False)
    async def accept(
        self,
        request: Request,
        reference_proposal_dependency: ReferenceProposalDependency,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
        data: ReferenceProposalAccept,
    ) -> Response[None]:
        await reference_proposal_dependency.check_proposal_pending(data.reference_proposal_id)

        await reference_proposal_dependency.accept(request.user.id, data)

        return await self.__count_reference(data.fusion_id, statistics_dependency, notification_dependency)

    @post(path="/accept_reference", dto=None, guards=[admin_only], include_in_schema=False)
    async def accept_reference(
        self,
        request: Request,
        reference_dependency: ReferenceDependency,
        reference_proposal_dependency: ReferenceProposalDependency,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
        data: ReferenceProposalAcceptReference,
    ) -> Response[None]:
        await reference_proposal_dependency.check_proposal_pending(data.reference_proposal_id)

        reference_insert = ReferenceInsert(
            reference_family_id=data.reference_family_id,
            reference_name=data.reference_name,
            reference_source=data.reference_source,
        )

        reference = await reference_dependency.insert(reference_insert, auto_commit=False)

        reference_proposal_accept = ReferenceProposalAccept(
            reference_proposal_id=data.reference_proposal_id,
            reference_id=reference.id,
            fusion_id=data.fusion_id,
        )

        # NOTE: commits everything at once, a failure leaves nothing behind.
        await reference_proposal_dependency.accept(request.user.id, reference_proposal_accept)
        await reference_dependency.invalidate_cache()

        return await self.__count_reference(data.fusion_id, statistics_dependency, notification_dependency)

    @post(path="/accept_reference_family", dto=None, guards=[admin_only], include_in_schema=False)
    async def accept_reference_family(
        self,
        request: Request,
        reference_dependency: ReferenceDependency,
        reference_family_dependency: ReferenceFamilyDependency,
        reference_proposal_dependency: ReferenceProposalDependency,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
        data: ReferenceProposalAcceptReferenceFamily,
    ) -> Response[None]:
        await reference_proposal_dependency.check_proposal_pending(data.reference_proposal_id)

        reference_family_insert = ReferenceFamilyInsert(reference_family_name=data.reference_family_name)

        reference_family = await reference_family_dependency.insert(reference_family_insert, auto_commit=False)

        reference_insert = ReferenceInsert(
            reference_family_id=reference_family.id,
            reference_name=data.reference_name,
            reference_source=data.reference_source,
        )

        reference = await reference_dependency.insert(reference_insert, auto_commit=False)

        reference_proposal_accept = ReferenceProposalAccept(
            reference_proposal_id=data.reference_proposal_id,
            reference_id=reference.id,
            fusion_id=data.fusion_id,
        )

        # NOTE: commits everything at once, a failure leaves nothing behind.
        await reference_proposal_dependency.accept(request.user.id, reference_proposal_accept)
        await reference_family_dependency.invalidate_cache()
        await reference_dependency.invalidate_cache()

        return await self.__count_reference(data.fusion_id, statistics_dependency, notification_dependency)
