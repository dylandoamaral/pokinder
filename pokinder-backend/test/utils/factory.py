from datetime import UTC, datetime
from uuid import UUID, uuid4

from bcrypt import gensalt, hashpw
from sqlalchemy import insert, text
from sqlalchemy.ext.asyncio import AsyncSession

from src.component.account import Account
from src.component.account.account_table import AccountRole
from src.component.creator import Creator
from src.component.family import Family
from src.component.fusion import Fusion
from src.component.fusion_reference import FusionReference
from src.component.pokemon import Pokemon
from src.component.reference import Reference
from src.component.reference_family import ReferenceFamily
from src.component.reference_proposal import ReferenceProposal
from src.component.reference_proposal.reference_proposal_table import (
    ReferenceProposalStatus,
)
from src.component.vote import Vote, VoteType
from src.utils.sqlalchemy import BaseTable

DEFAULT_PASSWORD = "password"  # noqa: S105


class Factory:
    """Insert rows with sensible defaults, so that a test only specifies what matters to it."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.pokedex_id = 0

    async def _save(self, instance: BaseTable) -> None:
        self.session.add(instance)
        await self.session.commit()

    async def create_account(
        self,
        username: str = "Red",
        password: str = DEFAULT_PASSWORD,
        role: AccountRole = AccountRole.USER,
    ) -> Account:
        account = Account(
            id=uuid4(),
            username=username,
            email=f"{username.lower()}@pokinder.test",
            # NOTE: use the minimum number of rounds to keep the tests fast.
            password=hashpw(password.encode("utf-8"), gensalt(4)),
            role=role,
        )
        await self._save(account)
        return account

    async def create_pokemon(self, name: str, families: list[Family] | None = None) -> Pokemon:
        """The pokedex ids follow the creation order."""
        self.pokedex_id += 1
        pokemon = Pokemon(
            name=name,
            type_1="Normal",
            height=1,
            weight=1,
            name_separator_index="1",
            pokedex_id=self.pokedex_id,
            families=families or [],
        )
        await self._save(pokemon)
        return pokemon

    async def create_fusion(
        self,
        head: Pokemon | None = None,
        body: Pokemon | None = None,
        vote_score: int = 0,
        vote_count: int = 0,
        is_hidden: bool = False,
        creators: list[Creator] | None = None,
    ) -> Fusion:
        head = head or await self.create_pokemon(f"Pokemon {uuid4()}"[:50])
        body = body or head
        fusion = Fusion(
            path=f"{head.pokedex_id}.{body.pokedex_id}",
            head_id=head.id,
            body_id=body.id,
            vote_score=vote_score,
            vote_count=vote_count,
            is_removed=False,
            is_hidden=is_hidden,
            creators=creators or [],
        )
        await self._save(fusion)
        return fusion

    async def create_vote(
        self,
        account_id: UUID,
        fusion: Fusion,
        vote_type: VoteType = VoteType.LIKED,
        created_at: datetime | None = None,
    ) -> Vote:
        """Insert the vote only, the score of the fusion is not updated."""
        vote = Vote(
            account_id=account_id,
            fusion_id=fusion.id,
            vote_type=vote_type,
            created_at=created_at or datetime.now(UTC),
        )
        await self._save(vote)
        return vote

    async def create_reference_family(self, name: str) -> ReferenceFamily:
        reference_family = ReferenceFamily(name=name)
        await self._save(reference_family)
        return reference_family

    async def create_reference(self, family: ReferenceFamily, name: str) -> Reference:
        reference = Reference(name=name, source="https://source.test", family_id=family.id)
        await self._save(reference)
        return reference

    async def create_reference_proposal(self, proposer: Account, fusion: Fusion) -> ReferenceProposal:
        reference_proposal = ReferenceProposal(
            reference_name="Mario",
            reference_family_name="Nintendo",
            status=ReferenceProposalStatus.PENDING,
            fusion_id=fusion.id,
            proposer_id=proposer.id,
        )
        await self._save(reference_proposal)
        return reference_proposal

    async def link_reference(self, fusion: Fusion, reference: Reference, proposer: Account) -> None:
        reference_proposal = await self.create_reference_proposal(proposer, fusion)
        await self.session.execute(
            insert(FusionReference).values(
                fusion_id=fusion.id,
                reference_id=reference.id,
                reference_proposal_id=reference_proposal.id,
            )
        )
        await self.session.commit()

    async def refresh_fusions(self) -> None:
        """Do the work of pg_cron, required before reading fusion_denormalized."""
        await self.session.execute(text("REFRESH MATERIALIZED VIEW fusion_denormalized"))
        await self.session.commit()

    async def create_cron_run(self, jobname: str, status: str, start_time: datetime) -> None:
        await self.session.execute(
            text(
                """
                INSERT INTO cron.job_run_details (jobid, status, start_time)
                SELECT jobid, :status, :start_time FROM cron.job WHERE jobname = :jobname
                """
            ),
            {"jobname": jobname, "status": status, "start_time": start_time},
        )
        await self.session.commit()
