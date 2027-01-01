from test.utils.authentication import build_user_headers
from test.utils.factory import Factory

from httpx import AsyncClient

from src.component.account.account_table import AccountRole


async def test_list_is_cached_by_filter_until_a_reference_is_added(client: AsyncClient, factory: Factory) -> None:
    headers = build_user_headers(await factory.create_account("Oak", role=AccountRole.ADMIN))
    nintendo = await factory.create_reference_family("Nintendo")
    sega = await factory.create_reference_family("Sega")
    await factory.create_reference(nintendo, "Mario")
    await factory.create_reference(sega, "Sonic")

    async def list_references(**parameters: str) -> list[dict]:
        return (await client.get("/reference", params=parameters, headers=headers)).json()

    before = await list_references(reference_family_id=str(nintendo.id))
    # NOTE: the factory doesn't invalidate the cache, unlike the API.
    await factory.create_reference(nintendo, "Luigi")
    cached = await list_references(reference_family_id=str(nintendo.id))
    other = await list_references(reference_family_name="Sega")
    body = {
        "reference_name": "Peach",
        "reference_source": "https://source.test",
        "reference_family_id": str(nintendo.id),
    }
    added = (await client.post("/reference", json=body, headers=headers)).json()
    after = await list_references(reference_family_id=str(nintendo.id))

    assert [reference["name"] for reference in before] == ["Mario"]
    assert cached == before
    assert [reference["name"] for reference in other] == ["Sonic"]
    assert {reference["name"] for reference in after} == {"Mario", "Luigi", "Peach"}
    assert added in after
