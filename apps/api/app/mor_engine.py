from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Dict, List, Optional, Set
from .halal_gate import ProductComplianceInput, evaluate_halal_compliance

# 10 态 + 2 终态白名单迁移表
ALLOWED_TRANSITIONS: Dict[str, Set[str]] = {
    "inquiry": {"quoted"},
    "quoted": {"ordered"},
    "ordered": {"pending_payment"},
    "pending_payment": {"escrowed", "refunded"},
    "escrowed": {"sourcing"},
    "sourcing": {"inspection", "refunded"},
    "inspection": {"shipped", "disputed"},
    "shipped": {"received"},
    "received": {"approval_pending", "disputed"},
    "approval_pending": {"settled", "disputed"},
    "disputed": {"refunded", "settled"},
    "settled": set(),
    "refunded": set(),
}


class MorStateError(Exception):
    def __init__(self, status_code: int, detail: str, from_state: str = "", to_state: str = ""):
        self.status_code = status_code
        self.detail = detail
        self.from_state = from_state
        self.to_state = to_state
        super().__init__(detail)


@dataclass
class MorOrder:
    id: int
    order_no: str
    site_id: str
    order_type: str  # sale | purchase
    product_id: int
    quantity: int
    unit_price_usd: float
    total_amount_usd: float
    destination_country: str
    created_by: int
    status: str = "inquiry"
    parent_order_id: Optional[int] = None
    currency: str = "fiat_card"
    tx_hash: Optional[str] = None
    approved_by: Optional[int] = None
    requires_manual_review: bool = False
    refund_approval_pending: bool = False
    idempotency_key: Optional[str] = None
    audit_trail: List[Dict[str, str]] = field(default_factory=list)


class MorOrderEngine:
    """MoR 背靠背订单状态机引擎（单进程内存/可对接 Neon Postgres）。"""

    def __init__(self) -> None:
        self._orders: Dict[int, MorOrder] = {}
        self._idempotency_index: Dict[str, int] = {}
        self._seq = 1

    def create_order(
        self,
        order_type: str,
        product_id: int,
        quantity: int,
        unit_price_usd: float,
        destination_country: str,
        created_by: int,
        parent_order_id: Optional[int] = None,
        currency: str = "fiat_card",
        site_id: str = "halal",
        idempotency_key: Optional[str] = None,
    ) -> MorOrder:
        if idempotency_key and idempotency_key in self._idempotency_index:
            existing_id = self._idempotency_index[idempotency_key]
            return self._orders[existing_id]

        if site_id != "halal":
            raise MorStateError(400, "仅允许 halal 站点订单进入此引擎")
        if order_type == "purchase" and parent_order_id is None:
            raise MorStateError(400, "purchase 采购单必须绑定 parent_order_id")
        if order_type == "purchase" and parent_order_id not in self._orders:
            raise MorStateError(404, f"关联销售主单 {parent_order_id} 不存在")

        total = round(quantity * unit_price_usd, 2)
        oid = self._seq
        self._seq += 1
        order = MorOrder(
            id=oid,
            order_no=f"MOR-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{oid:04d}",
            site_id=site_id,
            order_type=order_type,
            parent_order_id=parent_order_id,
            product_id=product_id,
            quantity=quantity,
            unit_price_usd=unit_price_usd,
            total_amount_usd=total,
            destination_country=destination_country.upper(),
            created_by=created_by,
            currency=currency,
            requires_manual_review=(total >= 1000.0),
            idempotency_key=idempotency_key,
        )
        self._record_audit(order, "CREATE", "inquiry", created_by)
        self._orders[oid] = order
        if idempotency_key:
            self._idempotency_index[idempotency_key] = oid
        return order

    def get_order_pnl(self, sale_order_id: int) -> Dict[str, object]:
        sale = self.get_order(sale_order_id)
        if sale.order_type != "sale":
            raise MorStateError(400, "PnL 核算仅支持 sale 销售主单")
        purchases = [
            o for o in self._orders.values()
            if o.order_type == "purchase" and o.parent_order_id == sale.id
        ]
        total_purchase = round(sum(p.total_amount_usd for p in purchases), 2)
        gross_margin = round(sale.total_amount_usd - total_purchase, 2)
        return {
            "sale_order_no": sale.order_no,
            "sale_total_usd": sale.total_amount_usd,
            "purchase_count": len(purchases),
            "purchase_total_usd": total_purchase,
            "gross_margin_usd": gross_margin,
            "is_profitable": gross_margin >= 0,
        }

    def get_order(self, order_id: int) -> MorOrder:
        if order_id not in self._orders:
            raise MorStateError(404, f"订单 {order_id} 不存在")
        return self._orders[order_id]

    def transition(
        self,
        order_id: int,
        to_state: str,
        actor_id: int,
        product: Optional[ProductComplianceInput] = None,
        tx_hash: Optional[str] = None,
        inspection_passed: Optional[bool] = None,
    ) -> MorOrder:
        order = self.get_order(order_id)
        from_state = order.status

        if to_state not in ALLOWED_TRANSITIONS.get(from_state, set()):
            raise MorStateError(
                400,
                f"非法状态迁移: {from_state} -> {to_state}",
                from_state=from_state,
                to_state=to_state,
            )

        # 节点1：quoted -> ordered 必须过 sellable_check
        if to_state == "ordered":
            if product is None:
                raise MorStateError(400, "place 下单校验缺少商品合规信息")
            res = evaluate_halal_compliance(product, order.quantity, order.destination_country)
            if not res.sellable:
                raise MorStateError(409, f"[{res.reason_code}] {res.message}", from_state, to_state)

        # 节点2：pending_payment -> escrowed 复查闸门 + 链上 tx_hash 强校验
        if to_state == "escrowed":
            if product is not None:
                res = evaluate_halal_compliance(product, order.quantity, order.destination_country)
                if not res.sellable:
                    raise MorStateError(409, f"[{res.reason_code}] {res.message}", from_state, to_state)
            if order.currency == "usdt" and not tx_hash:
                raise MorStateError(400, "USDT 托管必须提供链上 tx_hash", from_state, to_state)
            if tx_hash:
                order.tx_hash = tx_hash

        # 节点3：inspection -> shipped 质检必须通过
        if from_state == "inspection" and to_state == "shipped":
            if inspection_passed is not True:
                raise MorStateError(400, "MS1500 质检未通过，禁止发货", from_state, to_state)

        # 节点4：双人审批约束 (settled 或 refunded 审批人 != 发起人)
        if to_state in {"settled", "refunded"} and from_state in {"approval_pending", "disputed"}:
            if actor_id == order.created_by:
                raise MorStateError(400, "双人审批冲突：审批人不得与订单发起人为同一人", from_state, to_state)
            order.approved_by = actor_id
            order.refund_approval_pending = False

        # 质检失败走 disputed 自动触发退款审批单
        if from_state == "inspection" and to_state == "disputed":
            order.refund_approval_pending = True

        order.status = to_state
        self._record_audit(order, f"TRANSITION:{from_state}->{to_state}", to_state, actor_id)
        return order

    def _record_audit(self, order: MorOrder, action: str, state: str, actor_id: int) -> None:
        order.audit_trail.append({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": action,
            "state": state,
            "actor_id": str(actor_id),
        })
