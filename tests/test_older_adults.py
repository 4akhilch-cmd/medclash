"""The graph must keep a warning for every pair on the geriatric specialists' list that it can hold."""

from eval.older_adults_check import ROWS, missing_pairs


def test_every_listed_pair_has_a_warning() -> None:
    assert sum(map(len, ROWS.values())) == 105
    assert {name: gaps for name, gaps in missing_pairs().items() if gaps} == {}
