import numpy as np
import pytest
from stopping import Table, simulate


def test_integrals():
    d = Table(
        material="Teste",
        particle="Hipotética",
        source="Função de teste",
        values="1 2\n3 2",
        upper=2.5,
        lower=1.5,
    )
    assert simulate(d)["path"] == pytest.approx(0.5)
    d.values = "1 1\n2 2\n3 3"
    assert simulate(d)["path"] == pytest.approx(np.log(2.5 / 1.5))
    for raw in ["1 1\n2 2", "1 0\n3 1", "1 2\n1 3", "1 2\n3 NaN"]:
        d.values = raw
        with pytest.raises(ValueError):
            simulate(d)
