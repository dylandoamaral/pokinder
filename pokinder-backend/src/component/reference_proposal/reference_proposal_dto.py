from typing import Annotated

from litestar.contrib.sqlalchemy.dto import SQLAlchemyDTO
from litestar.dto import DTOConfig

from .reference_proposal_table import ReferenceProposal

DTO = SQLAlchemyDTO[ReferenceProposal]
ReturnDTO = SQLAlchemyDTO[ReferenceProposal]

return_dto_list_config = DTOConfig(
    max_nested_depth=3,
    exclude={
        "fusion.head",
        "fusion.body",
        "fusion.creators",
        "proposer.id",
        "proposer.role",
        "proposer.created_at",
    },
)
ReturnDTOList = SQLAlchemyDTO[Annotated[ReferenceProposal, return_dto_list_config]]
