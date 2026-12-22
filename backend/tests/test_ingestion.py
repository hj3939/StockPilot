import pandas as pd
from pathlib import Path
from app.ingestion.load import validate


DATA = Path(__file__).resolve().parents[2] / "data_csv" / "inventory_assistant_dummy_data"


def test_supplied_data_passes_validation():
    inventory = pd.read_csv(DATA / "inventory_enriched_dummy.csv")
    suppliers = pd.read_csv(DATA / "suppliers_dummy.csv")
    stores = pd.read_csv(DATA / "stores_dummy.csv")
    assert validate(inventory, suppliers, stores) == []


def test_duplicate_row_is_rejected():
    inventory = pd.read_csv(DATA / "inventory_enriched_dummy.csv").head(2).copy()
    inventory = pd.concat([inventory, inventory.iloc[[0]]], ignore_index=True)
    suppliers = pd.read_csv(DATA / "suppliers_dummy.csv")
    stores = pd.read_csv(DATA / "stores_dummy.csv")
    problems = validate(inventory, suppliers, stores)
    assert any("duplicate" in problem for problem in problems)
