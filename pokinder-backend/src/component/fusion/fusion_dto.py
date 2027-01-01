from typing import Annotated

from litestar.contrib.sqlalchemy.dto import SQLAlchemyDTO
from litestar.dto import DTOConfig

from .fusion_table import Fusion

DTO = SQLAlchemyDTO[Fusion]
ReturnDTO = SQLAlchemyDTO[Fusion]

return_dto_draw_config = DTOConfig(max_nested_depth=2, exclude={"head.families", "body.families"})
ReturnDTODraw = SQLAlchemyDTO[Annotated[Fusion, return_dto_draw_config]]

return_dto_reference_config = DTOConfig(max_nested_depth=3, exclude={"head", "body", "creators"})
ReturnDTOReference = SQLAlchemyDTO[Annotated[Fusion, return_dto_reference_config]]
