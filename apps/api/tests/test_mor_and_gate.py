import unittest
from datetime import date, timedelta
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.halal_gate import ProductComplianceInput, evaluate_halal_compliance
from app.mor_engine import MorOrderEngine, MorStateError

try:
    from fastapi.testclient import TestClient
    from app.main import app as fastapi_app

    HAS_FASTAPI = True
except ImportError:
    HAS_FASTAPI = False


class TestHalalGateAndMorEngine(unittest.TestCase):
    def _valid_product(self) -> ProductComplianceInput:
        return ProductComplianceInput(
            product_id=1,
            product_type="direct",
            halal_certified=True,
            halal_certifier="宁夏伊协清真认证中心",
            halal_certificate_number="NX-2026-001",
            halal_certificate_expiry=date.today() + timedelta(days=180),
            halal_certificate_file_url="https://blob.example/cert.pdf",
            moq=100,
        )

    def test_sellable_gate_blocks_missing_elements_and_expiring_soon(self):
        p = self._valid_product()
        ok = evaluate_halal_compliance(p, 200, "AE")
        self.assertTrue(ok.sellable)

        p_exp = self._valid_product()
        p_exp.halal_certificate_expiry = date.today() + timedelta(days=15)
        res_exp = evaluate_halal_compliance(p_exp, 200, "AE")
        self.assertFalse(res_exp.sellable)
        self.assertEqual(res_exp.reason_code, "CERTIFICATE_EXPIRING_SOON")

        res_id = evaluate_halal_compliance(p, 200, "ID")
        self.assertFalse(res_id.sellable)
        self.assertEqual(res_id.reason_code, "DESTINATION_NOT_RECOGNIZED")

    def test_mor_state_machine_and_dual_approval(self):
        eng = MorOrderEngine()
        prod = self._valid_product()
        order = eng.create_order("sale", 1, 200, 10.0, "AE", created_by=101, currency="usdt")
        self.assertTrue(order.requires_manual_review)

        with self.assertRaises(MorStateError) as ctx:
            eng.transition(order.id, "ordered", actor_id=101, product=prod)
        self.assertEqual(ctx.exception.status_code, 400)

        eng.transition(order.id, "quoted", actor_id=101)
        eng.transition(order.id, "ordered", actor_id=101, product=prod)
        eng.transition(order.id, "pending_payment", actor_id=101)

        with self.assertRaises(MorStateError) as ctx_tx:
            eng.transition(order.id, "escrowed", actor_id=101, product=prod)
        self.assertEqual(ctx_tx.exception.status_code, 400)

        eng.transition(order.id, "escrowed", actor_id=101, product=prod, tx_hash="0xabc123")
        eng.transition(order.id, "sourcing", actor_id=101)
        eng.transition(order.id, "inspection", actor_id=101)
        eng.transition(order.id, "shipped", actor_id=101, inspection_passed=True)
        eng.transition(order.id, "received", actor_id=101)
        eng.transition(order.id, "approval_pending", actor_id=101)

        with self.assertRaises(MorStateError) as ctx_dup:
            eng.transition(order.id, "settled", actor_id=101)
        self.assertEqual(ctx_dup.exception.status_code, 400)

        done = eng.transition(order.id, "settled", actor_id=202)
        self.assertEqual(done.status, "settled")
        self.assertEqual(done.approved_by, 202)

    def test_inspection_failed_triggers_dispute_and_refund_approval(self):
        eng = MorOrderEngine()
        prod = self._valid_product()
        order = eng.create_order("sale", 1, 100, 10.0, "AE", created_by=101)
        eng.transition(order.id, "quoted", actor_id=101)
        eng.transition(order.id, "ordered", actor_id=101, product=prod)
        eng.transition(order.id, "pending_payment", actor_id=101)
        eng.transition(order.id, "escrowed", actor_id=101, product=prod)
        eng.transition(order.id, "sourcing", actor_id=101)
        eng.transition(order.id, "inspection", actor_id=101)

        disputed = eng.transition(order.id, "disputed", actor_id=101, inspection_passed=False)
        self.assertTrue(disputed.refund_approval_pending)

        refunded = eng.transition(order.id, "refunded", actor_id=202)
        self.assertEqual(refunded.status, "refunded")
        self.assertFalse(refunded.refund_approval_pending)

    def test_purchase_order_requires_parent(self):
        eng = MorOrderEngine()
        with self.assertRaises(MorStateError) as ctx:
            eng.create_order("purchase", 1, 100, 8.0, "AE", created_by=101)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_idempotency_and_pnl(self):
        eng = MorOrderEngine()
        s1 = eng.create_order("sale", 1, 500, 12.8, "AE", created_by=101, idempotency_key="req-001")
        s2 = eng.create_order("sale", 1, 500, 12.8, "AE", created_by=101, idempotency_key="req-001")
        self.assertEqual(s1.id, s2.id)

        eng.create_order("purchase", 1, 500, 9.8, "AE", created_by=202, parent_order_id=s1.id)
        pnl = eng.get_order_pnl(s1.id)
        self.assertEqual(pnl["sale_total_usd"], 6400.0)
        self.assertEqual(pnl["purchase_total_usd"], 4900.0)
        self.assertEqual(pnl["gross_margin_usd"], 1500.0)
        self.assertTrue(pnl["is_profitable"])

    @unittest.skipUnless(HAS_FASTAPI, "fastapi package not installed in local python")
    def test_http_routes(self):
        client = TestClient(fastapi_app)
        h = client.get("/api/mor/health")
        self.assertEqual(h.status_code, 200)
        self.assertTrue(h.json()["ok"])


if __name__ == "__main__":
    unittest.main()
