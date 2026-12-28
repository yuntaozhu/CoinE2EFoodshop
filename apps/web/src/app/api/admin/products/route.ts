import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { activateHalalProductCertificate } from '@/lib/halal-data';

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ ok: false, message: '需要管理员权限执行清真补证激活' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const productId = Number(body?.product_id);
    const certifier = String(body?.halal_certifier || '').trim();
    const certNumber = String(body?.halal_certificate_number || '').trim();
    const expiry = String(body?.halal_certificate_expiry || '').trim();
    const fileUrl = String(body?.halal_certificate_file_url || '').trim();

    if (!productId || !certifier || !certNumber || !expiry || !fileUrl) {
      return NextResponse.json(
        { ok: false, message: '清真证书四要素（机构、编号、有效期、文件URL）必须全部填写，禁止伪填或留空' },
        { status: 400 }
      );
    }

    const updated = await activateHalalProductCertificate({
      product_id: productId,
      halal_certifier: certifier,
      halal_certificate_number: certNumber,
      halal_certificate_expiry: expiry,
      halal_certificate_file_url: fileUrl,
      actor_id: Number(user.sub || 202),
    });

    if (!updated) {
      return NextResponse.json({ ok: false, message: '商品不存在' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, product: updated });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
