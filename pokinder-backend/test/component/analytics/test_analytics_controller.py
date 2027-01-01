from test.utils.authentication import build_guest_headers
from test.utils.factory import Factory
from uuid import uuid4

from httpx import AsyncClient

from src.component.creator import Creator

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
