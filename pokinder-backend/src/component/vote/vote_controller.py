from litestar import Controller, Response, post
from litestar.background_tasks import BackgroundTask

from src.component.vote.vote_model import VoteAdd
from src.security import Request
from src.shared.dependency.notification_dependency import NotificationDependency
from src.shared.dependency.statistics_dependency import StatisticsDependency
from src.utils.discord import render_milestone_total_with_image
from src.utils.env import retrieve_milestone_vote, retrieve_minio_endpoint

from .vote_dependency import VoteDependency
from .vote_dto import DTO, ReturnDTO


class VoteController(Controller):
    dto = DTO
    return_dto = ReturnDTO
    path = "/vote"

    @post(path="/", dto=None, include_in_schema=False)
    async def post_vote(
        self,
        request: Request,
        vote_dependency: VoteDependency,
        statistics_dependency: StatisticsDependency,
        notification_dependency: NotificationDependency,
        data: VoteAdd,
    ) -> Response[None]:
        is_new_vote = await vote_dependency.upsert(request.user.id, data)

        if not is_new_vote:
            return Response(None)

        background = None
        total_vote = await statistics_dependency.add_total_vote()
        if total_vote % retrieve_milestone_vote() == 0:
            fusion_url = f"{retrieve_minio_endpoint()}/fusions/{data.fusion_id}.webp"
            background = BackgroundTask(
                notification_dependency.send_notification,
                render_milestone_total_with_image(
                    total_vote,
                    "votes",
                    fusion_url,
                ),
            )

        return Response(None, background=background)
