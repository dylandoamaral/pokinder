from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.creator import Creator


async def test_names_are_sorted_and_cached(client: AsyncClient, session: AsyncSession) -> None:
    session.add_all([Creator(name="Sugimori"), Creator(name="nishida"), Creator(name="Arita")])
    await session.commit()
    first_response = await client.get("/creator")

    session.add(Creator(name="Himeno"))
    await session.commit()
    second_response = await client.get("/creator")

    assert first_response.json() == ["Arita", "nishida", "Sugimori"]
    assert second_response.json() == first_response.json()
