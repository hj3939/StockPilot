import json
import logging
import time
from pathlib import Path

import httpx
import yaml
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.api.routes.auth import get_current_user, require_csrf
from app.core.settings import settings
from app.db.models import User
from app.db.session import get_db
from app.services.inventory import paginated_inventory, dashboard_summary, inventory_detail


router = APIRouter(prefix="/api/v1/assistant", tags=["assistant"])
logger = logging.getLogger(__name__)
MAX_QUERY_RESULTS = 5
MAX_TOOL_ROUNDS = 3
PROMPT_FILE = Path(__file__).resolve().parents[2] / "prompts" / "assistant.yml"
QUERY_RESULT_FIELDS = (
    "inventory_record_id",
    "product_id",
    "product_name",
    "category",
    "record_date",
    "store_id",
    "store_name",
    "supplier_name",
    "current_stock",
    "daily_demand",
    "lead_time_days",
    "supplier_reliability_score",
    "promotion_active",
    "weather_impact",
    "stockout_risk",
    "stock_status",
    "replenishment_priority",
    "safety_stock_units",
    "reorder_point_units",
    "days_of_stock_cover",
    "estimated_days_until_stockout",
    "recommended_reorder_qty",
)


def load_system_prompt(prompt_file: Path = PROMPT_FILE) -> str:
    with prompt_file.open(encoding="utf-8") as file:
        prompt = yaml.safe_load(file)
    if not isinstance(prompt, dict) or not isinstance(prompt.get("system"), str) or not prompt["system"].strip():
        raise ValueError(f"{prompt_file} must define a non-empty 'system' prompt")
    return prompt["system"].strip()


SYSTEM_PROMPT = load_system_prompt()


class AskRequest(BaseModel):
    question: str


TOOLS = [
    {"type":"function","function":{"name":"query_inventory","description":"Filter and list at most five compact inventory records; includes total and truncation status.","parameters":{"type":"object","properties":{"search":{"type":"string"},"risk":{"type":"string"},"status":{"type":"string"},"category":{"type":"string"},"store":{"type":"string"},"supplier":{"type":"string"},"priority":{"type":"string"},"limit":{"type":"integer","minimum":1,"maximum":MAX_QUERY_RESULTS}}}}},
    {"type":"function","function":{"name":"aggregate_inventory","description":"Get exact counts, distributions, and per-store stockout-risk rankings","parameters":{"type":"object","properties":{}}}},
    {"type":"function","function":{"name":"get_inventory_record","description":"Get one record and history","parameters":{"type":"object","properties":{"inventory_record_id":{"type":"string"}},"required":["inventory_record_id"]}}},
]


def run_tool(name: str, arguments: dict, db: Session) -> dict:
    if name == "aggregate_inventory":
        data = dashboard_summary(db)
        return {k: data[k] for k in ["total_records","high_risk_count","high_risk_percentage","low_stock_count","critical_count","status_distribution","priority_distribution","store_risk","snapshot_basis"]}
    if name == "query_inventory":
        limit = min(max(int(arguments.get("limit", MAX_QUERY_RESULTS)), 1), MAX_QUERY_RESULTS)
        result = paginated_inventory(db, 1, limit, arguments.get("search",""), arguments.get("risk",""), arguments.get("status",""), arguments.get("category",""), arguments.get("store",""), arguments.get("supplier",""), arguments.get("priority",""), "product_name", "asc")
        items = result["items"]
        return {
            "items": [{field: item.get(field) for field in QUERY_RESULT_FIELDS} for item in items],
            "total": result["total"],
            "returned": len(items),
            "truncated": result["total"] > len(items),
        }
    if name == "get_inventory_record":
        item = inventory_detail(db, arguments["inventory_record_id"])
        return item or {"found": False}
    raise HTTPException(status_code=400, detail="Unsupported tool")


@router.post("/ask")
async def ask(payload: AskRequest, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question is required")
    if len(question) > 1000:
        raise HTTPException(status_code=413, detail="Question is too long")
    if not settings.groq_api_key:
        return {
            "question": question,
            "answer": "The assistant is not configured. Set GROQ_API_KEY in .env.",
            "retrieval_mode": "none",
            "assumptions": ["Latest snapshot per product and store"],
            "sources": [],
            "truncated": False,
        }
    start = time.time()
    messages = [
        {"role":"system","content":SYSTEM_PROMPT},
        {"role":"user","content":question},
    ]
    headers = {"Authorization": f"Bearer {settings.groq_api_key}", "Content-Type":"application/json"}
    retrieval_mode = "none"
    tool_sources = []
    results_truncated = False
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            for _ in range(MAX_TOOL_ROUNDS):
                response = await client.post(
                    f"{settings.groq_base_url.rstrip('/')}/chat/completions",
                    headers=headers,
                    json={"model":settings.groq_model,"messages":messages,"tools":TOOLS,"tool_choice":"auto","temperature":0},
                )
                response.raise_for_status()
                message = response.json()["choices"][0]["message"]
                tool_calls = message.get("tool_calls")
                if not tool_calls:
                    answer = message.get("content") or "I could not answer from the available records."
                    break
                messages.append(message)
                for call in tool_calls:
                    name = call["function"]["name"]
                    arguments = json.loads(call["function"].get("arguments") or "{}")
                    result = run_tool(name, arguments, db)
                    retrieval_mode = "sql"
                    results_truncated = results_truncated or result.get("truncated", False)
                    for item in result.get("items", []) if isinstance(result, dict) else []:
                        if isinstance(item, dict) and item.get("inventory_record_id"):
                            tool_sources.append(item["inventory_record_id"])
                    if name == "get_inventory_record" and isinstance(result, dict) and result.get("inventory_record_id"):
                        tool_sources.append(result["inventory_record_id"])
                    messages.append({"role":"tool","tool_call_id":call["id"],"content":json.dumps(result)})
            else:
                raise HTTPException(
                    status_code=502,
                    detail="Assistant exceeded its tool-call limit. Try a narrower question.",
                )
    except httpx.HTTPStatusError as exc:
        try:
            body = exc.response.json()
            error = body.get("error") if isinstance(body, dict) else None
            message = error.get("message") if isinstance(error, dict) else None
        except (ValueError, TypeError):
            message = None
        logger.error(
            "Groq returned HTTP %s: %s",
            exc.response.status_code,
            (message or "no error message")[:500],
        )
        raise HTTPException(
            status_code=502,
            detail=f"Groq rejected the request (HTTP {exc.response.status_code}). Check backend logs.",
        ) from exc
    except httpx.RequestError as exc:
        logger.error("Could not reach Groq API (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Could not reach Groq API") from exc
    unique_sources = list(dict.fromkeys(tool_sources))
    return {
        "question": question,
        "answer": answer,
        "retrieval_mode": retrieval_mode,
        "assumptions": ["Latest snapshot per product and store", "Low stock is current_stock < reorder_point_units"],
        "sources": [{"inventory_record_id": source_id, "fields": ["inventory_record_id","record_date","stockout_risk","stock_status","replenishment_priority"]} for source_id in unique_sources],
        "truncated": results_truncated or len(unique_sources) >= 100,
        "latency_ms": int((time.time() - start) * 1000),
    }


@router.post("/search")
async def search(payload: dict, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    query = str(payload.get("query", "")).strip()
    limit = min(max(int(payload.get("limit", 20)), 1), 100)
    if not query:
        raise HTTPException(status_code=400, detail="Query is required")
    result = paginated_inventory(db, 1, limit, search=query)
    return {"items": result["items"], "retrieval_mode": "sql", "truncated": result["total"] > limit}
