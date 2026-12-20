import { NextRequest, NextResponse } from 'next/server';

const MS1500_CHECKLIST = [
  '1. 清真证书四要素核验与有效期核对',
  '2. 宰杀方式与阿訇/机构签章核验',
  '3. 外包装清真标识与批号一致性',
  '4. 无猪肉/酒精及非清真添加剂污染检查',
  '5. 3PL 专柜物理隔离与 Serertu 洁净洗柜证明',
  '6. 中心温度 ≤ -18°C 抽检记录',
  '7. 出厂铅封号与装箱照片比对',
  '8. 换柜新铅封拍照存证',
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body?.action || 'ms1500_inspect';
    const inspector = body?.inspector || 'sgs';

    if (action === 'seal_verify') {
      return NextResponse.json({
        ok: true,
        action,
        inspector,
        seal_no: body?.seal_no || 'HT-SEAL-88412',
        intact: true,
        verified_at: new Date().toISOString(),
      });
    }

    if (action === 'container_swap') {
      return NextResponse.json({
        ok: true,
        action,
        warehouse: body?.warehouse || 'yizhihang',
        old_container: body?.old_container || 'DOM-401',
        new_container: 'MAERSK-RCM-4012',
        new_seal_no: `HT-SEAL-${Date.now().toString().slice(-5)}`,
        serertu_cleaned: true,
      });
    }

    return NextResponse.json({
      ok: true,
      action: 'ms1500_inspect',
      inspector,
      passed: true,
      checklist: MS1500_CHECKLIST.map((item) => ({ item, status: 'PASS' })),
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
