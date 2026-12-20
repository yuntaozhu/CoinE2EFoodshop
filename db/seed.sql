-- ============================================================================
-- HALAITRADE 洁净清真测试数据 (严禁任何非清真/IT/汽配/爬虫来源)
-- ============================================================================

INSERT INTO tradeclaw_halal.halal_mutual_recognition (destination_country, authority_name, accepted_certifier) VALUES
('AE', 'ESMA / MoIAT', '宁夏伊协清真认证中心'),
('AE', 'ESMA / MoIAT', 'JAKIM Malaysia'),
('AE', 'ESMA / MoIAT', 'MUI / BPJPH Indonesia'),
('MY', 'JAKIM', 'JAKIM Malaysia'),
('MY', 'JAKIM', '宁夏伊协清真认证中心'),
('SA', 'SFDA', '宁夏伊协清真认证中心'),
('SA', 'SFDA', 'JAKIM Malaysia'),
('ID', 'BPJPH', 'MUI / BPJPH Indonesia')
ON CONFLICT DO NOTHING;

INSERT INTO tradeclaw_halal.products (
    name, brand, category, category_name, category_icon,
    price_usd, floor_price_usd, moq, product_type,
    halal_certified, halal_certifier, halal_certificate_number,
    halal_certificate_expiry, halal_certificate_file_url,
    yellow_flag, specs_json, origin_country, image_url
) VALUES
(
    '清真冷冻盐池滩羊分割肉（带骨羊排）', '盐池牧场', 'halal-food', '清真肉类', '🥩',
    12.80, 11.20, 500, 'direct',
    TRUE, '宁夏伊协清真认证中心', 'NX-HALAL-2026-0881',
    '2027-06-30', 'https://blob.halaitrade.example/certs/nx-2026-0881.pdf',
    FALSE, '{"净重": "10kg/箱", "储藏温度": "-18°C", "保质期": "12个月", "宰杀方式": "阿訇手工诵经宰杀"}'::jsonb,
    '中国宁夏', '/images/halal-mutton.svg'
),
(
    '清真精选冷冻去骨牛肉（牛腩/上脑）', '天顺源清真', 'halal-food', '清真肉类', '🥩',
    9.50, 8.40, 1000, 'direct',
    TRUE, 'JAKIM Malaysia', 'MY-JAKIM-2026-3412',
    '2027-09-15', 'https://blob.halaitrade.example/certs/jakim-3412.pdf',
    FALSE, '{"净重": "20kg/箱", "储藏温度": "-18°C", "脂肪含量": "<15%", "清真等级": "MS1500出口级"}'::jsonb,
    '中国新疆', '/images/halal-beef.svg'
),
(
    '清真全脂高钙速溶驼奶粉（出口装）', '丝路驼铃', 'halal-food', '乳制品', '🧀',
    24.00, 20.50, 200, 'direct',
    TRUE, '宁夏伊协清真认证中心', 'NX-HALAL-2026-1102',
    '2027-11-20', 'https://blob.halaitrade.example/certs/nx-1102.pdf',
    FALSE, '{"规格": "400g/罐 × 12罐/箱", "蛋白质": "≥22g/100g", "保质期": "24个月"}'::jsonb,
    '中国内蒙古', '/images/halal-dairy.svg'
),
(
    '清真复合牛肉干零食礼盒（待补证示例）', '草原风味', 'halal-food', '清真零食', '🍪',
    6.20, 5.50, 300, 'marketplace',
    FALSE, NULL, NULL,
    NULL, NULL,
    TRUE, '{"规格": "250g/袋", "口味": "原味/孜然", "halal_assess": "halal-word-no-cert-detail"}'::jsonb,
    '中国甘肃', '/images/halal-snack.svg'
),
(
    '清真出口级复合香辛料与牛油火锅底料', '兰香坊', 'halal-food', '调味品', '🌶️',
    4.80, 4.10, 500, 'direct',
    TRUE, 'MUI / BPJPH Indonesia', 'ID-BPJPH-2026-5509',
    '2027-03-01', 'https://blob.halaitrade.example/certs/bpjph-5509.pdf',
    FALSE, '{"规格": "500g/袋", "配料": "纯牛油、花椒、八角、辣椒", "保质期": "18个月"}'::jsonb,
    '中国四川', '/images/halal-spice.svg'
);
