from test.utils.authentication import build_guest_headers, build_user_headers
from test.utils.factory import Factory
from uuid import uuid4

from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.creator import Creator
from src.component.reference_proposal import ReferenceProposal
from src.component.reference_proposal.reference_proposal_table import (
    ReferenceProposalStatus,
)
from src.component.vote import VoteType

FAVORITES = ("favorite_pokemon_head", "favorite_pokemon_body", "favorite_creator")


async def test_analytics_have_no_favorites_when_the_database_is_empty(client: AsyncClient) -> None:
    response = await client.get("/analytics", headers=build_guest_headers(uuid4()))

    assert response.status_code == 200
    for scope in ("community", "user"):
        assert [response.json()[scope][favorite] for favorite in FAVORITES] == [None, None, None]


async def test_analytics_do_not_cache_missing_favorites(client: AsyncClient, factory: Factory) -> None:
    await client.get("/analytics", headers=build_guest_headers(uuid4()))
    pikachu = await factory.create_pokemon("Pikachu")
    await factory.create_fusion(pikachu, vote_score=80, vote_count=1, creators=[Creator(name="Ash")])
    await factory.refresh_fusions()

    # NOTE: another guest, because the whole response is cached by account.
    response = await client.get("/analytics", headers=build_guest_headers(uuid4()))

    community = response.json()["community"]
    assert [community[favorite]["name"] for favorite in FAVORITES] == ["Pikachu", "Pikachu", "Ash"]


async def test_analytics_of_the_user_only_use_its_own_votes(client: AsyncClient, factory: Factory) -> None:
    red, blue = await factory.create_account("Red"), await factory.create_account("Blue")
    pikachu, eevee, ditto = [await factory.create_pokemon(name) for name in ("Pikachu", "Eevee", "Ditto")]
    liked_fusion = await factory.create_fusion(pikachu, eevee, creators=[Creator(name="Ash")])
    disliked_fusion = await factory.create_fusion(eevee, pikachu, creators=[Creator(name="Gary")])
    other_fusion = await factory.create_fusion(ditto, ditto, creators=[Creator(name="Misty")])
    await factory.create_vote(red.id, liked_fusion, VoteType.LIKED)
    await factory.create_vote(red.id, disliked_fusion, VoteType.DISLIKED)
    await factory.create_vote(blue.id, other_fusion, VoteType.FAVORITE)
    reference = await factory.create_reference(await factory.create_reference_family("Nintendo"), "Mario")
    await factory.link_reference(liked_fusion, reference, red)
    await factory.create_reference_proposal(blue, other_fusion)
    await factory.refresh_fusions()

    user = (await client.get("/analytics", headers=build_user_headers(red))).json()["user"]

    assert {scope: user[scope] for scope in ("vote_count", "dislike_count", "like_count", "favorite_count")} == {
        "vote_count": 2,
        "dislike_count": 1,
        "like_count": 1,
        "favorite_count": 0,
    }
    assert [(user[favorite]["name"], user[favorite]["average_score"]) for favorite in FAVORITES] == [
        ("Pikachu", 100),
        ("Eevee", 100),
        ("Ash", 100),
    ]
    assert user["favorite_creator"]["filename"] == str(liked_fusion.id)
    assert (user["reference_proposal_count"], user["validated_reference_proposal_count"]) == (1, 0)


async def test_analytics_of_the_community(client: AsyncClient, session: AsyncSession, factory: Factory) -> None:
    red, blue = await factory.create_account("Red"), await factory.create_account("Blue")
    pikachu, eevee = await factory.create_pokemon("Pikachu"), await factory.create_pokemon("Eevee")
    fusion = await factory.create_fusion(pikachu, eevee, 200, 10, creators=[Creator(name="Ash")])
    await factory.create_fusion(eevee, pikachu, 50, 10, creators=[Creator(name="Gary")])
    await factory.create_vote(red.id, fusion, VoteType.FAVORITE)
    await factory.create_vote(blue.id, fusion, VoteType.LIKED)
    family = await factory.create_reference_family("Nintendo")
    for name in ("Mario", "Luigi"):
        await factory.link_reference(fusion, await factory.create_reference(family, name), red)
    await session.execute(update(ReferenceProposal).values(status=ReferenceProposalStatus.VALIDATED))
    await factory.refresh_fusions()

    community = (await client.get("/analytics", headers=build_user_headers(red))).json()["community"]

    favorites = [community.pop(favorite) for favorite in FAVORITES]
    assert [(favorite["name"], favorite["average_score"]) for favorite in favorites] == [
        ("Pikachu", 200),
        ("Eevee", 200),
        ("Ash", 200),
    ]
    assert community == {
        # NOTE: the ranking of the accounts is not refreshed.
        "account_count": 0,
        "fusion_count": 2,
        "creator_count": 2,
        "vote_count": 2,
        "dislike_count": 0,
        "favorite_count": 1,
        "like_count": 1,
        "reference_family_count": 1,
        "reference_count": 2,
        "reference_fusion_count": 2,
        "reference_proposer_count": 1,
    }

    await factory.create_reference(family, "Peach")
    other_response = await client.get("/analytics", headers=build_user_headers(blue))
    assert other_response.json()["community"]["reference_count"] == 2
