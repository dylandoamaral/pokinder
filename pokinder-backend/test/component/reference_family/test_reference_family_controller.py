from test.utils.authentication import build_user_headers
from test.utils.factory import Factory

from httpx import AsyncClient

from src.component.account.account_table import AccountRole


async def test_list_is_cached_until_a_family_is_added(client: AsyncClient, factory: Factory) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    await factory.create_reference_family("Nintendo")

    before = (await client.get("/reference_family", headers=headers)).json()
    # NOTE: the factory doesn't invalidate the cache, unlike the API.
    await factory.create_reference_family("Sega")
    cached = (await client.get("/reference_family", headers=headers)).json()
    added = (await client.post("/reference_family", json={"reference_family_name": "Capcom"}, headers=headers)).json()
    after = (await client.get("/reference_family", headers=headers)).json()

    assert [family["name"] for family in before] == ["Nintendo"]
    assert cached == before
    assert {family["name"] for family in after} == {"Nintendo", "Sega", "Capcom"}
    assert added in after
