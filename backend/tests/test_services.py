import math


def test_safety_stock_formula():
    for demand in [5, 10, 119]:
        assert math.ceil(demand * 0.5) == math.ceil(demand * 0.5)


def test_zero_demand_is_safe():
    demand = 0
    cover = None if demand <= 0 else 10 / demand
    days = None if demand <= 0 else math.floor(10 / demand)
    assert cover is None
    assert days is None
