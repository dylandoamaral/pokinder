from test.utils.authentication import build_guest_headers, build_user_headers
from test.utils.environment import MILESTONE
from test.utils.factory import Factory
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from litestar.stores.memory import MemoryStore
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account.account_table import AccountRole
from src.component.fusion_reference import FusionReference
from src.component.reference import Reference
from src.component.reference_family import ReferenceFamily
from src.component.reference_proposal import ReferenceProposal
from src.component.reference_proposal.reference_proposal_table import (
    ReferenceProposalStatus,
)
from src.shared.dependency.statistics_dependency_postgres_redis import (
    TOTAL_REFERENCE_KEY,
)
from src.utils.store import CounterStore


async def list_fusion_references(session: AsyncSession) -> list[tuple[UUID, UUID, UUID]]:
    result = await session.execute(select(FusionReference))
    return [tuple(row) for row in result.all()]


async def test_list_only_returns_the_username_of_the_proposer(client: AsyncClient, factory: Factory) -> None:
    proposal = await factory.create_reference_proposal(
        await factory.create_account("Red"), await factory.create_fusion()
    )

    response = await client.get("/reference_proposal", params={"limit": 10}, headers=build_guest_headers(uuid4()))

    assert response.status_code == 200
    assert [(record["id"], record["proposer"]) for record in response.json()] == [
        (str(proposal.id), {"username": "Red"})
    ]


async def test_only_registered_accounts_can_propose_references(
    client: AsyncClient, session: AsyncSession, factory: Factory
) -> None:
    user = await factory.create_account("Red")
    fusion = await factory.create_fusion()
    body = {"fusions_id": str(fusion.id), "reference_name": "Mario", "reference_family_name": "Nintendo"}

    guest_response = await client.post("/reference_proposal", json=body, headers=build_guest_headers(uuid4()))
    user_response = await client.post("/reference_proposal", json=body, headers=build_user_headers(user))

    assert (guest_response.status_code, user_response.status_code) == (403, 201)
    proposals = (await session.scalars(select(ReferenceProposal))).all()
    assert [proposal.proposer_id for proposal in proposals] == [user.id]


@pytest.mark.parametrize("action", ["refuse", "accept", "accept_reference", "accept_reference_family"])
async def test_only_admins_can_judge_proposals(client: AsyncClient, factory: Factory, action: str) -> None:
    user = await factory.create_account("Red", role=AccountRole.USER)
    admin = await factory.create_account("Oak", role=AccountRole.ADMIN)
    path = f"/reference_proposal/{action}"

    assert (await client.post(path, json={}, headers=build_guest_headers(uuid4()))).status_code == 401
    assert (await client.post(path, json={}, headers=build_user_headers(user))).status_code == 401
    # NOTE: the admin passes the guard and is only blocked by the empty body.
    assert (await client.post(path, json={}, headers=build_user_headers(admin))).status_code == 400


async def test_accept_links_the_reference_to_the_fusion(
    client: AsyncClient, session: AsyncSession, factory: Factory
) -> None:
    admin = await factory.create_account("Oak", role=AccountRole.ADMIN)
    fusion = await factory.create_fusion()
    proposal = await factory.create_reference_proposal(await factory.create_account("Red"), fusion)
    reference = await factory.create_reference(await factory.create_reference_family("Nintendo"), "Mario")

    response = await client.post(
        "/reference_proposal/accept",
        json={
            "reference_proposal_id": str(proposal.id),
            "reference_id": str(reference.id),
            "fusion_id": str(fusion.id),
        },
        headers=build_user_headers(admin),
    )

    assert response.status_code == 201
    await session.refresh(proposal)
    assert (proposal.status, proposal.judge_id) == (ReferenceProposalStatus.VALIDATED, admin.id)
    assert await list_fusion_references(session) == [(fusion.id, reference.id, proposal.id)]


async def test_accept_reference_family_creates_the_missing_family_and_reference(
    client: AsyncClient, session: AsyncSession, factory: Factory
) -> None:
    admin = await factory.create_account("Oak", role=AccountRole.ADMIN)
    fusion = await factory.create_fusion()
    proposal = await factory.create_reference_proposal(await factory.create_account("Red"), fusion)

    response = await client.post(
        "/reference_proposal/accept_reference_family",
        json={
            "reference_proposal_id": str(proposal.id),
            "reference_family_name": " Nintendo ",
            "reference_name": " Mario ",
            "reference_source": "https://source.test",
            "fusion_id": str(fusion.id),
        },
        headers=build_user_headers(admin),
    )

    assert response.status_code == 201
    reference = (await session.scalars(select(Reference))).one()
    await session.refresh(reference, ["family"])
    assert (reference.family.name, reference.name) == ("Nintendo", "Mario")
    assert await list_fusion_references(session) == [(fusion.id, reference.id, proposal.id)]


@pytest.mark.parametrize("action", ["accept_reference", "accept_reference_family"])
async def test_accepting_a_new_reference_updates_the_cached_lists(
    client: AsyncClient, factory: Factory, action: str
) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    fusion = await factory.create_fusion()
    proposal = await factory.create_reference_proposal(await factory.create_account("Red"), fusion)
    family = await factory.create_reference_family("Nintendo")
    await factory.create_reference(family, "Mario")
    families = {"accept_reference": "Nintendo", "accept_reference_family": "Sega"}

    async def list_names(path: str) -> set[str]:
        return {record["name"] for record in (await client.get(path, headers=headers)).json()}

    assert (await list_names("/reference"), await list_names("/reference_family")) == ({"Mario"}, {"Nintendo"})

    response = await client.post(
        f"/reference_proposal/{action}",
        json={
            "reference_proposal_id": str(proposal.id),
            "reference_family_id": str(family.id),
            "reference_family_name": families[action],
            "reference_name": "Sonic",
            "reference_source": "https://source.test",
            "fusion_id": str(fusion.id),
        },
        headers=headers,
    )

    assert response.status_code == 201
    assert await list_names("/reference") == {"Mario", "Sonic"}
    assert await list_names("/reference_family") == {"Nintendo", families[action]}


async def test_refuse_keeps_the_reason_and_does_not_link_the_fusion(
    client: AsyncClient, session: AsyncSession, factory: Factory
) -> None:
    admin = await factory.create_account("Oak", role=AccountRole.ADMIN)
    proposal = await factory.create_reference_proposal(
        await factory.create_account("Red"), await factory.create_fusion()
    )

    response = await client.post(
        "/reference_proposal/refuse",
        json={"reference_proposal_id": str(proposal.id), "reason": "Not a reference"},
        headers=build_user_headers(admin),
    )

    assert response.status_code == 201
    await session.refresh(proposal)
    assert (proposal.status, proposal.judge_id) == (ReferenceProposalStatus.REFUSED, admin.id)
    assert proposal.reason == "Not a reference"
    assert await list_fusion_references(session) == []


async def test_judging_an_unknown_proposal_is_not_found(client: AsyncClient, factory: Factory) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    unknown_id = str(uuid4())

    refuse_response = await client.post(
        "/reference_proposal/refuse",
        json={"reference_proposal_id": unknown_id, "reason": "Not a reference"},
        headers=headers,
    )
    accept_response = await client.post(
        "/reference_proposal/accept",
        json={"reference_proposal_id": unknown_id, "reference_id": unknown_id, "fusion_id": unknown_id},
        headers=headers,
    )

    assert refuse_response.status_code == 404
    assert accept_response.status_code == 404


@pytest.mark.parametrize("judgement", ["accept", "refuse"])
@pytest.mark.parametrize("action", ["refuse", "accept", "accept_reference", "accept_reference_family"])
async def test_a_judged_proposal_can_not_be_judged_again(
    client: AsyncClient,
    session: AsyncSession,
    factory: Factory,
    statistics_store: MemoryStore,
    judgement: str,
    action: str,
) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    fusion = await factory.create_fusion()
    proposal = await factory.create_reference_proposal(await factory.create_account("Red"), fusion)
    family = await factory.create_reference_family("Nintendo")
    reference = await factory.create_reference(family, "Mario")
    new_reference = {"reference_name": "Luigi", "reference_source": "https://source.test", "fusion_id": str(fusion.id)}
    bodies = {
        "refuse": {"reason": "Not a reference"},
        "accept": {"reference_id": str(reference.id), "fusion_id": str(fusion.id)},
        "accept_reference": {"reference_family_id": str(family.id), **new_reference},
        "accept_reference_family": {"reference_family_name": "Sega", **new_reference},
    }

    async def judge(name: str) -> Response:
        body = {"reference_proposal_id": str(proposal.id), **bodies[name]}
        return await client.post(f"/reference_proposal/{name}", json=body, headers=headers)

    assert (await judge(judgement)).status_code == 201
    await session.refresh(proposal)
    status = proposal.status
    fusion_references = await list_fusion_references(session)
    total_reference = await statistics_store.get(TOTAL_REFERENCE_KEY)

    response = await judge(action)

    assert (response.status_code, response.json()["detail"]) == (409, "PROPOSAL_ALREADY_JUDGED")
    await session.refresh(proposal)
    assert proposal.status == status
    assert await list_fusion_references(session) == fusion_references
    assert await statistics_store.get(TOTAL_REFERENCE_KEY) == total_reference
    # NOTE: nothing is created for a judgement that is rejected.
    assert (await session.scalars(select(Reference.name))).all() == ["Mario"]
    assert (await session.scalars(select(ReferenceFamily.name))).all() == ["Nintendo"]


@pytest.mark.parametrize("action", ["accept_reference", "accept_reference_family"])
async def test_a_failed_acceptance_leaves_nothing_behind_and_can_be_retried(
    client: AsyncClient,
    session: AsyncSession,
    factory: Factory,
    statistics_store: CounterStore,
    notifications: list[dict],
    action: str,
) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    fusion = await factory.create_fusion()
    proposal = await factory.create_reference_proposal(await factory.create_account("Red"), fusion)
    family = await factory.create_reference_family("Nintendo")
    families = {"accept_reference": ["Nintendo"], "accept_reference_family": ["Nintendo", "Sega"]}
    await statistics_store.initialize_counter(TOTAL_REFERENCE_KEY, MILESTONE - 1)

    async def accept(fusion_id: UUID) -> Response:
        body = {
            "reference_proposal_id": str(proposal.id),
            "reference_family_id": str(family.id),
            "reference_family_name": "Sega",
            "reference_name": "Sonic",
            "reference_source": "https://source.test",
            "fusion_id": str(fusion_id),
        }
        return await client.post(f"/reference_proposal/{action}", json=body, headers=headers)

    # NOTE: the link to the fusion is the last step, and fails for an unknown fusion.
    assert (await accept(uuid4())).status_code == 500

    await session.refresh(proposal)
    assert proposal.status == ReferenceProposalStatus.PENDING
    assert (await session.scalars(select(Reference))).all() == []
    assert (await session.scalars(select(ReferenceFamily.name))).all() == ["Nintendo"]
    assert await statistics_store.get_counter(TOTAL_REFERENCE_KEY) == MILESTONE - 1
    assert notifications == []

    assert (await accept(fusion.id)).status_code == 201

    await session.refresh(proposal)
    assert proposal.status == ReferenceProposalStatus.VALIDATED
    reference = (await session.scalars(select(Reference))).one()
    assert await list_fusion_references(session) == [(fusion.id, reference.id, proposal.id)]
    assert (await session.scalars(select(ReferenceFamily.name).order_by(ReferenceFamily.name))).all() == families[
        action
    ]
    assert await statistics_store.get_counter(TOTAL_REFERENCE_KEY) == MILESTONE
    assert len(notifications) == 1
