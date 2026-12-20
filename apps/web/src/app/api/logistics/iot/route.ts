import { NextResponse } from 'next/server';

export async function GET() {
  const containers = [
    {
      container_id: 'SF-COLD-9921',
      carrier: '顺丰冷运 (sf-yinchuan)',
      route: '银川保税仓 → 青岛港 → 迪拜杰贝阿里港',
      temp_c: -18.4,
      humidity_pct: 62,
      door_status: 'SEALED_LOCKED',
      seal_no: 'HT-SEAL-88412',
      halal_segregation: 'Serertu 洁净专柜已验',
      gps: '25.0112° N, 55.0611° E',
      status: 'IN_TRANSIT',
    },
    {
      container_id: 'MAERSK-RCM-4012',
      carrier: 'Maersk RCM (yizhihang 青岛)',
      route: '青岛怡之航冷库 → 巴生港 (Port Klang)',
      temp_c: -19.1,
      humidity_pct: 58,
      door_status: 'SEALED_LOCKED',
      seal_no: 'HT-SEAL-77319',
      halal_segregation: 'MS1500 独立冷链舱',
      gps: '3.0005° N, 101.3914° E',
      status: 'AT_3PL_INSPECTION',
    },
    {
      container_id: 'XXH-BONDED-318',
      carrier: '新协航冷链 (sf-shanghai)',
      route: '上海外高桥保税冷库 → 吉达港 (Jeddah)',
      temp_c: -17.9,
      humidity_pct: 60,
      door_status: 'SEALED_LOCKED',
      seal_no: 'HT-SEAL-66201',
      halal_segregation: 'SFDA 合规隔离舱',
      gps: '21.4858° N, 39.1925° E',
      status: 'IN_TRANSIT',
    },
  ];

  return NextResponse.json({
    ok: true,
    total_active: containers.length,
    containers,
  });
}
