from typing import Annotated

from litestar.params import Parameter

MAXIMUM_LIMIT = 200

Limit = Annotated[int, Parameter(ge=1, le=MAXIMUM_LIMIT)]
Offset = Annotated[int, Parameter(ge=0)]
