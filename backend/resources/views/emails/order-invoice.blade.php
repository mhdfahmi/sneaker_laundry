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
              <p style="margin:6px 0 0;font-size:13px;color:#fce7f3;">Kode Pesanan &amp; Tagihan Resmi</p>
            </td>
          </tr>

          <tr>
            <td style="padding:28px 24px;">
              <p style="margin:0 0 12px;font-size:15px;">Halo <strong>{{ $order->customer_name }}</strong>,</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Berikut adalah kode pelacakan pesanan dan rincian tagihan layanan perawatan sepatu Anda di <strong>shoeVive</strong>:
              </p>

              <div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:12px;padding:16px;text-align:center;margin-bottom:16px;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7e22ce;font-weight:700;">Kode Pesanan Anda</div>
                <div style="font-size:24px;font-weight:800;font-family:monospace;color:#581c87;margin-top:6px;">{{ $order->order_code }}</div>
                <div style="margin-top:8px;">
                  @if($order->payment_status === 'paid')
                    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:700;">SUDAH DIBAYAR (LUNAS)</span>
                  @else
                    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:700;">BELUM DIBAYAR</span>
                  @endif
                </div>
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

              @if($order->payment_status !== 'paid')
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:20px;text-align:center;">
                  <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:8px;">Metode Pembayaran Tagihan</div>
                  @if(isset($message) && file_exists(public_path('images/qris-shoevive.jpg')))
                    <p style="margin:0 0 10px;font-size:12px;color:#475569;">Scan QRIS (<strong>MAMEK STORE, GROSIR</strong>):</p>
                    <img src="{{ $message->embed(public_path('images/qris-shoevive.jpg')) }}" alt="QRIS shoeVive" style="max-width:240px;width:100%;border-radius:10px;border:1px solid #cbd5e1;margin-bottom:12px;">
                  @endif
                  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px;font-size:12px;color:#334155;">
                    <div style="font-weight:700;color:#581c87;margin-bottom:4px;">Atau Transfer Bank BNI</div>
                    <div>No. Rekening: <strong style="font-size:14px;font-family:monospace;color:#0f172a;">1790564809</strong></div>
                    <div>a/n <strong>Muhammad Fahmi Abdillah Mahri</strong></div>
                  </div>
                </div>
              @endif

              <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;font-size:12px;color:#78350f;margin-bottom:22px;">
                Untuk melacak proses pengerjaan sepatu, masukkan <strong>Kode Pesanan ({{ $order->order_code }})</strong> dan <strong>Nama Konsumen ({{ $order->customer_name }})</strong> di halaman Cek Status Pesanan.
              </div>

              <div style="text-align:center;">
                <a href="{{ $trackingUrl }}" style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#db2777);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
                  Lacak Status &amp; Lihat Tagihan
                </a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="background:#f8fafc;padding:16px 24px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;text-align:center;">
              Kirim bukti bayar atau hubungi Admin shoeVive di WhatsApp <strong>+62 895-3293-98040</strong>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
