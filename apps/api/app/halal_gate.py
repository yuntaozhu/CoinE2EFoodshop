from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple
from pydantic import BaseModel

# 目的港官方清真互认矩阵（ESMA / JAKIM / SFDA / BPJPH）
MUTUAL_RECOGNITION_MATRIX: Dict[str, List[str]] = {
    "AE": ["宁夏伊协清真认证中心", "JAKIM Malaysia", "MUI / BPJPH Indonesia", "ESMA UAE"],
    "MY": ["JAKIM Malaysia", "宁夏伊协清真认证中心", "MUI / BPJPH Indonesia"],
    "SA": ["宁夏伊协清真认证中心", "JAKIM Malaysia", "SFDA Saudi"],
    "ID": ["MUI / BPJPH Indonesia", "JAKIM Malaysia"],
}

SANCTIONED_COUNTRIES = {"IR", "KP", "SY"}


class ProductComplianceInput(BaseModel):
    product_id: int
    product_type: str
    halal_certified: bool
    halal_certifier: Optional[str] = None
    halal_certificate_number: Optional[str] = None
    halal_certificate_expiry: Optional[date] = None
    halal_certificate_file_url: Optional[str] = None
    moq: int = 1


class SellableCheckResult(BaseModel):
    sellable: bool
    yellow_flag: bool
    reason_code: str
    message: str


def evaluate_halal_compliance(
    product: ProductComplianceInput,
    quantity: int,
    destination_country: str = "AE",
    today: Optional[date] = None,
) -> SellableCheckResult:
    """
    清真可售闸门 (Fail-Closed):
    1. 受制裁地区直接拦截
    2. 数量必须 >= MOQ
    3. 必须为 direct 自营且 halal_certified=True
    4. 四要素 (certifier, number, expiry, file_url) 齐全且未过期
    5. 距到期 < 30 天打 yellow_flag=True 且禁止直接成交
    6. 校验证书签发机构是否在目的港互认矩阵内
    """
    now = today or date.today()
    dest = destination_country.upper()

    if dest in SANCTIONED_COUNTRIES:
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="SANCTIONED_DESTINATION",
            message=f"目的国 {dest} 处于合规限制名单，禁止交易。",
        )

    if quantity < product.moq:
        return SellableCheckResult(
            sellable=False,
            yellow_flag=False,
            reason_code="BELOW_MOQ",
            message=f"采购数量 {quantity} 低于最小起订量 {product.moq}。",
        )

    if product.product_type != "direct":
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="NON_DIRECT_SKU",
            message="该商品为待核验商品，请登记采购意向由人工审核激活。",
        )

    has_four_elements = all([
        product.halal_certified,
        bool(product.halal_certifier),
        bool(product.halal_certificate_number),
        product.halal_certificate_expiry is not None,
        bool(product.halal_certificate_file_url),
    ])
    if not has_four_elements:
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="MISSING_HALAL_FOUR_ELEMENTS",
            message="清真证书四要素不完整，已打黄旗待人工补证。",
        )

    assert product.halal_certificate_expiry is not None
    if product.halal_certificate_expiry <= now:
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="CERTIFICATE_EXPIRED",
            message="清真证书已过期，禁止下单。",
        )

    if product.halal_certificate_expiry < now + timedelta(days=30):
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="CERTIFICATE_EXPIRING_SOON",
            message="清真证书有效期不足 30 天（yellow_flag），需补办续期。",
        )

    accepted = MUTUAL_RECOGNITION_MATRIX.get(dest)
    if accepted is not None and product.halal_certifier not in accepted:
        return SellableCheckResult(
            sellable=False,
            yellow_flag=True,
            reason_code="DESTINATION_NOT_RECOGNIZED",
            message=f"认证机构 {product.halal_certifier} 暂不在目的港 {dest} 互认清单内。",
        )

    return SellableCheckResult(
        sellable=True,
        yellow_flag=False,
        reason_code="OK",
        message="清真四要素及目的港互认校验通过。",
    )
