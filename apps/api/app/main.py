import os
from dataclasses import asdict
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from .halal_gate import ProductComplianceInput
from .mor_engine import MorOrderEngine, MorStateError

app = FastAPI(title="HALAITRADE MoR API", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = MorOrderEngine()


class CreateOrderReq(BaseModel):
    order_type: str = "sale"
    product_id: int
    quantity: int
    unit_price_usd: float
    destination_country: str = "AE"
    created_by: int
    parent_order_id: Optional[int] = None
    currency: str = "fiat_card"
    site_id: str = "halal"
    idempotency_key: Optional[str] = None


class TransitionReq(BaseModel):
    to_state: str
    actor_id: int
    product: Optional[ProductComplianceInput] = None
    tx_hash: Optional[str] = None
    inspection_passed: Optional[bool] = None


class ActionReq(BaseModel):
    actor_id: int
    product: Optional[ProductComplianceInput] = None
    tx_hash: Optional[str] = None
    inspection_passed: Optional[bool] = None


def _persist_audit_to_pg(order_no: str, action: str, state: str, actor_id: int) -> None:
    """当配置了 DATABASE_URL (Neon/Postgres) 时，同步写入审计日志表。"""
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        return
    try:
        import psycopg  # type: ignore

        with psycopg.connect(dsn) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO tradeclaw_halal.audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
                    VALUES (%s, %s, %s, %s, %s, %s::jsonb)
                    """,
                    (actor_id, "system", action, "mor_order", order_no, f'{{"status": "{state}"}}'),
                )
                cur.execute(
                    """
                    INSERT INTO tradeclaw_halal.outbox_events (aggregate_type, aggregate_id, event_type, payload)
                    VALUES (%s, %s, %s, %s::jsonb)
                    """,
                    ("mor_order", order_no, action, f'{{"status": "{state}", "actor_id": {actor_id}}}'),
                )
            conn.commit()
    except Exception:
        # 避免无库演示环境阻塞主状态机流转
        pass


@app.get("/api/mor/health")
def health():
    return {
        "ok": True,
        "service": "halal-mor-api",
        "site_id": "halal",
        "db_configured": bool(os.environ.get("DATABASE_URL")),
    }


@app.get("/api/mor/orders")
def list_orders(site_id: str = Query(default="halal")):
    if site_id != "halal":
        raise HTTPException(status_code=400, detail={"message": "仅允许查询 halal 站点订单"})
    orders = [asdict(o) for o in engine._orders.values() if o.site_id == site_id]
    return {"ok": True, "total": len(orders), "orders": orders}


@app.post("/api/mor/orders")
def create_order(req: CreateOrderReq):
    try:
        order = engine.create_order(**req.model_dump())
        _persist_audit_to_pg(order.order_no, "CREATE", order.status, req.created_by)
        return {"ok": True, "order": asdict(order)}
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})


@app.get("/api/mor/orders/{sale_order_id}/pnl")
def get_order_pnl(sale_order_id: int):
    try:
        return {"ok": True, "pnl": engine.get_order_pnl(sale_order_id)}
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})


@app.get("/api/mor/orders/{order_id}")
def get_order(order_id: int):
    try:
        return {"ok": True, "order": asdict(engine.get_order(order_id))}
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})


@app.get("/api/mor/orders/{sale_order_id}/pnl")
def get_order_pnl(sale_order_id: int):
    try:
        return {"ok": True, "pnl": engine.get_order_pnl(sale_order_id)}
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})


def _do_transition(order_id: int, to_state: str, req: ActionReq):
    try:
        order = engine.transition(
            order_id=order_id,
            to_state=to_state,
            actor_id=req.actor_id,
            product=req.product,
            tx_hash=req.tx_hash,
            inspection_passed=req.inspection_passed,
        )
        _persist_audit_to_pg(order.order_no, f"TRANSITION->{to_state}", order.status, req.actor_id)
        return {"ok": True, "order": asdict(order)}
    except MorStateError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail={"message": e.detail, "from": e.from_state, "to": e.to_state},
        )


@app.post("/api/mor/orders/{order_id}/transition")
def transition_order(order_id: int, req: TransitionReq):
    return _do_transition(
        order_id,
        req.to_state,
        ActionReq(
            actor_id=req.actor_id,
            product=req.product,
            tx_hash=req.tx_hash,
            inspection_passed=req.inspection_passed,
        ),
    )


@app.post("/api/mor/orders/{order_id}/quote")
def quote_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "quoted", req)


@app.post("/api/mor/orders/{order_id}/place")
def place_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "ordered", req)


@app.post("/api/mor/orders/{order_id}/escrow")
def escrow_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "escrowed", req)


@app.post("/api/mor/orders/{order_id}/settle")
def settle_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "settled", req)


@app.post("/api/mor/orders/{order_id}/dispute")
def dispute_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "disputed", req)


@app.post("/api/mor/orders/{order_id}/refund")
def refund_order(order_id: int, req: ActionReq):
    return _do_transition(order_id, "refunded", req)


class BackToBackPurchaseReq(BaseModel):
    supplier_unit_price_usd: float
    actor_id: int


@app.post("/api/mor/orders/{sale_order_id}/purchase")
def create_back_to_back_purchase(sale_order_id: int, req: BackToBackPurchaseReq):
    """基于买家 sale 销售单，背靠背创建工厂 purchase 采购单并核算 MoR 毛利。"""
    try:
        sale_order = engine.get_order(sale_order_id)
        if sale_order.order_type != "sale":
            raise MorStateError(400, "只能基于 sale 类型主单生成背靠背 purchase 采购单")

        purchase_order = engine.create_order(
            order_type="purchase",
            product_id=sale_order.product_id,
            quantity=sale_order.quantity,
            unit_price_usd=req.supplier_unit_price_usd,
            destination_country=sale_order.destination_country,
            created_by=req.actor_id,
            parent_order_id=sale_order.id,
            currency="cnh",
            site_id=sale_order.site_id,
        )
        _persist_audit_to_pg(purchase_order.order_no, "CREATE_BACK_TO_BACK_PURCHASE", purchase_order.status, req.actor_id)
        gross_margin_usd = round(sale_order.total_amount_usd - purchase_order.total_amount_usd, 2)
        return {
            "ok": True,
            "sale_order_no": sale_order.order_no,
            "purchase_order": asdict(purchase_order),
            "gross_margin_usd": gross_margin_usd,
        }
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})


@app.get("/api/mor/orders/{sale_order_id}/pnl")
def get_order_pnl(sale_order_id: int):
    try:
        return {"ok": True, "pnl": engine.get_order_pnl(sale_order_id)}
    except MorStateError as e:
        raise HTTPException(status_code=e.status_code, detail={"message": e.detail})
