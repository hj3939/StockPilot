from app.api.routes import assistant


def test_load_system_prompt_from_yaml(tmp_path):
    prompt_file = tmp_path / "assistant.yml"
    prompt_file.write_text("system: |-\n  Answer concisely.\n", encoding="utf-8")

    assert assistant.load_system_prompt(prompt_file) == "Answer concisely."


def test_load_system_prompt_rejects_missing_system_field(tmp_path):
    prompt_file = tmp_path / "assistant.yml"
    prompt_file.write_text("version: 1\n", encoding="utf-8")

    try:
        assistant.load_system_prompt(prompt_file)
    except ValueError as exc:
        assert "system" in str(exc)
    else:
        raise AssertionError("Expected malformed prompt YAML to raise ValueError")


def test_query_inventory_caps_and_compacts_tool_results(monkeypatch):
    calls = {}
    item = {
        "inventory_record_id": "record-1",
        "product_name": "Widget",
        "current_stock": 4,
        "assistant_context": "large context that should not be sent to the model",
    }

    def fake_paginated_inventory(db, page, page_size, *args):
        calls["page_size"] = page_size
        return {"items": [item], "total": 12}

    monkeypatch.setattr(assistant, "paginated_inventory", fake_paginated_inventory)

    result = assistant.run_tool("query_inventory", {"limit": 100}, object())

    assert calls["page_size"] == assistant.MAX_QUERY_RESULTS
    assert result == {
        "items": [
            {
                field: item.get(field)
                for field in assistant.QUERY_RESULT_FIELDS
            }
        ],
        "total": 12,
        "returned": 1,
        "truncated": True,
    }


def test_aggregate_inventory_includes_store_risk(monkeypatch):
    summary = {
        "total_records": 10,
        "high_risk_count": 3,
        "high_risk_percentage": 30,
        "low_stock_count": 2,
        "critical_count": 1,
        "status_distribution": [],
        "priority_distribution": [],
        "store_risk": [{"store_id": "S-1", "high_risk_count": 3}],
        "snapshot_basis": "latest per product and store",
    }
    monkeypatch.setattr(assistant, "dashboard_summary", lambda db: summary)

    result = assistant.run_tool("aggregate_inventory", {}, object())

    assert result["store_risk"] == summary["store_risk"]
