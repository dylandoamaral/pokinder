import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import UUID

import pytest
from litestar.exceptions import ClientException, NotFoundException

from src.component.fusion.fusion_controller import FusionController
from src.component.fusion.fusion_dependency_postgres import FusionDependencyPostgres

FUSION_ID = UUID("12345678-1234-4234-8234-123456789012")


@pytest.mark.parametrize("variant", ["_1", "_1a", "a", ""])
def test_detail_controller_accepts_valid_variants(variant):
    dependency = SimpleNamespace(detail=AsyncMock(return_value="result"))
    request = SimpleNamespace(user=SimpleNamespace(id=FUSION_ID))
    result = asyncio.run(FusionController.get_detail.fn(None, request, dependency, "Head", "Body", variant, FUSION_ID))
    assert result == "result"
    dependency.detail.assert_awaited_once_with(FUSION_ID, "Head", "Body", variant, FUSION_ID)


@pytest.mark.parametrize("variant", ["_abc", "_1_", "a/b"])
def test_detail_controller_rejects_malformed_variants(variant):
    dependency = SimpleNamespace(detail=AsyncMock())
    request = SimpleNamespace(user=SimpleNamespace(id=FUSION_ID))
    with pytest.raises(ClientException):
        asyncio.run(FusionController.get_detail.fn(None, request, dependency, "Head", "Body", variant, FUSION_ID))
    dependency.detail.assert_not_awaited()


def session_with_fusion(path):
    fusion = SimpleNamespace(
        id=FUSION_ID,
        path=path,
        is_removed=False,
        head_name="Head",
        head_name_separator_index="1",
        head_pokedex_id=1,
        head_type_1="Normal",
        head_type_2=None,
        body_name="Body",
        body_name_separator_index="1",
        body_pokedex_id=2,
        body_type_1="Normal",
        body_type_2=None,
        references=[],
        creators=[],
    )
    fusion_result = MagicMock()
    fusion_result.all.return_value = [(fusion, None, None)]
    counts_result = MagicMock()
    counts_result.all.return_value = []
    return SimpleNamespace(execute=AsyncMock(side_effect=[fusion_result, counts_result]))


@pytest.mark.parametrize(
    "path,variant", [("219.450_1", "_1"), ("146.450_1a", "_1a"), ("421.074a", "a"), ("208.088", "")]
)
def test_detail_selects_variant_path(path, variant):
    session = session_with_fusion(path)
    result = asyncio.run(FusionDependencyPostgres(session).detail(FUSION_ID, "Head", "Body", variant, FUSION_ID))
    assert result.fusion.path == path


def test_detail_does_not_match_another_variant():
    session = session_with_fusion("219.450_1")
    with pytest.raises(NotFoundException):
        asyncio.run(FusionDependencyPostgres(session).detail(FUSION_ID, "Head", "Body", "", FUSION_ID))
