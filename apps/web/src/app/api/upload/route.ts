import { put } from '@vercel/blob';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ ok: false, message: '仅限运营管理员上传认证文件' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ ok: false, message: '请选择要上传的证书或验货文件' }, { status: 400 });
    }

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(`halal-certs/${Date.now()}-${file.name}`, file, {
        access: 'public',
      });
      return NextResponse.json({ ok: true, url: blob.url, storage: 'vercel-blob' });
    }

    // 未配置 BLOB_READ_WRITE_TOKEN 时的受控开发回退
    return NextResponse.json({
      ok: true,
      url: `https://blob.halaitrade.example/certs/${Date.now()}-${encodeURIComponent(file.name)}`,
      storage: 'fallback-preview',
      note: '未检测到 BLOB_READ_WRITE_TOKEN，已生成预览占位链接。请在 Vercel Storage 绑定 Blob 后自动切换为真实持久化。',
    });
  } catch (err) {
    return NextResponse.json({ ok: false, message: String(err) }, { status: 400 });
  }
}
