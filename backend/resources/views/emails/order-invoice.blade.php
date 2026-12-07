<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Kode Pesanan &amp; Tagihan shoeVive</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e9d5ff;">
          <tr>
            <td style="background:linear-gradient(135deg,#581c87,#db2777);padding:28px 24px;color:#ffffff;text-align:center;">
              <h1 style="margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">shoeVive Studio</h1>
              <p style="margin:6px 0 0;font-size:13px;color:#fce7f3;">Konfirmasi Pemesanan &amp; Rincian Tagihan</p>
            </td>
          </tr>

          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 12px;font-size:15px;">Halo <strong>{{ $order->customer_name }}</strong>,</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Terima kasih telah memesan layanan perawatan sepatu di <strong>shoeVive</strong>. Berikut adalah kode pesanan dan rincian tagihan Anda:
              </p>

              <div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7e22ce;font-weight:700;">Kode Pesanan Anda</div>
                <div style="font-size:24px;font-weight:800;font-family:monospace;color:#581c87;margin-top:6px;">{{ $order->order_code }}</div>
              </div>

              <table width="100%" cellpadding="8" cellspacing="0" style="font-size:13px;border-collapse:collapse;margin-bottom:20px;">
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="color:#64748b;">Nama Konsumen</td>
                  <td align="right" style="font-weight:700;">{{ $order->customer_name }}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="color:#64748b;">No. WhatsApp</td>
                  <td align="right" style="font-weight:600;">{{ $order->customer_phone }}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="color:#64748b;">Paket Layanan</td>
                  <td align="right" style="font-weight:600;">{{ $order->service?->name ?? 'Layanan Cuci Sepatu' }}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="color:#64748b;">Sepatu</td>
                  <td align="right" style="font-weight:600;">{{ trim(($order->shoe_brand ?? '') . ' ' . ($order->shoe_model ?? '')) ?: '-' }}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="color:#64748b;">Estimasi Selesai</td>
                  <td align="right" style="font-weight:600;">{{ optional($order->estimated_ready_at)->format('d M Y') ?? '-' }}</td>
                </tr>
                <tr>
                  <td style="color:#0f172a;font-weight:700;font-size:14px;padding-top:12px;">Total Tagihan</td>
                  <td align="right" style="color:#db2777;font-weight:800;font-size:16px;padding-top:12px;">
                    Rp {{ number_format((float) $order->total_price, 0, ',', '.') }}
                  </td>
                </tr>
              </table>

              <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;font-size:12px;color:#78350f;margin-bottom:22px;">
                Untuk melacak proses pengerjaan sepatu, masukkan <strong>Kode Pesanan ({{ $order->order_code }})</strong> dan <strong>Nama Konsumen ({{ $order->customer_name }})</strong> di halaman Cek Status Pesanan.
              </div>

              <div style="text-align:center;">
                <a href="{{ $trackingUrl }}" style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#db2777);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
                  Lacak Status Pesanan Sekarang
                </a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="background:#f8fafc;padding:16px 24px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;text-align:center;">
              Butuh bantuan? Hubungi WhatsApp Admin shoeVive di <strong>+62 895-3293-98040</strong>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
