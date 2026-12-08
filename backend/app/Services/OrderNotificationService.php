<?php

namespace App\Services;

use App\Mail\OrderInvoiceMail;
use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class OrderNotificationService
{
    public const BANK_NAME = 'Bank BNI';
    public const BANK_ACCOUNT = '1790564809';
    public const BANK_HOLDER = 'Muhammad Fahmi Abdillah Mahri';
    public const QRIS_MERCHANT = 'MAMEK STORE, GROSIR (NMID: ID1026605089477)';

    /**
     * Kirim kode pesanan & rincian tagihan (plus QRIS & Rekening BNI) ke Email dan WhatsApp konsumen.
     */
    public function sendOrderReceipt(Order $order): array
    {
        $order->loadMissing('service');

        $emailResult = $this->sendEmailReceipt($order);
        $waResult = $this->sendWhatsappReceipt($order);

        if ($emailResult['sent'] || $waResult['sent']) {
            $order->forceFill(['invoice_sent_at' => now()])->save();
        }

        return [
            'email'    => $emailResult,
            'whatsapp' => $waResult,
        ];
    }

    /**
     * Normalisasi nomor HP Indonesia menjadi format internasional 628xxx.
     */
    public function normalizeWhatsappNumber(string $phone): string
    {
        $digits = preg_replace('/[^0-9]/', '', $phone) ?? '';
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '0')) {
            return '62' . substr($digits, 1);
        }
        if (str_starts_with($digits, '8')) {
            return '62' . $digits;
        }
        return $digits;
    }

    /**
     * Susun teks tagihan, kode pesanan, status bayar, rekening BNI & tautan QRIS untuk WhatsApp konsumen.
     */
    public function buildWhatsappReceiptText(Order $order): string
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
        $trackingUrl = $frontendUrl . '/order-tracking?code=' . urlencode($order->order_code) . '&name=' . urlencode($order->customer_name);
        $qrisUrl = $frontendUrl . '/images/qris-shoevive.jpg';

        $serviceName = $order->service?->name ?? 'Layanan Cuci Sepatu';
        $shoeInfo = trim(($order->shoe_brand ?? '') . ' ' . ($order->shoe_model ?? '')) ?: '-';
        $totalFormatted = 'Rp ' . number_format((float) $order->total_price, 0, ',', '.');
        $estimatedDate = $order->estimated_ready_at ? $order->estimated_ready_at->format('d M Y') : '-';
        $paymentLabel = $order->payment_status === 'paid' ? 'SUDAH DIBAYAR (LUNAS)' : 'BELUM DIBAYAR';

        $lines = [
            "Halo *{$order->customer_name}* 👋",
            "Berikut *Kode Pesanan & Tagihan Resmi* Anda dari *shoeVive Studio*:",
            "",
            "• *Kode Pesanan:* {$order->order_code}",
            "• *Nama Konsumen:* {$order->customer_name}",
            "• *Layanan:* {$serviceName}",
            "• *Sepatu:* {$shoeInfo}",
            "• *Estimasi Selesai:* {$estimatedDate}",
            "• *Total Tagihan:* {$totalFormatted}",
            "• *Status Pembayaran:* {$paymentLabel}",
        ];

        if ($order->payment_status !== 'paid') {
            $lines[] = "";
            $lines[] = "*Pembayaran Tagihan:*";
            $lines[] = "1️⃣ *Transfer " . self::BANK_NAME . ":* " . self::BANK_ACCOUNT;
            $lines[] = "   a/n *" . self::BANK_HOLDER . "*";
            $lines[] = "2️⃣ *QRIS (" . self::QRIS_MERCHANT . "):*";
            $lines[] = "   Lihat/Scan QRIS: {$qrisUrl}";
            $lines[] = "   _(Atau buka link lacak di bawah untuk langsung scan QRIS)_";
        }

        $lines[] = "";
        $lines[] = "Pantau proses pengerjaan sepatu Anda (masukkan *Kode Pesanan* + *Nama Konsumen*):";
        $lines[] = $trackingUrl;
        $lines[] = "";
        $lines[] = "Konfirmasi pembayaran / tanya admin: +62 895-3293-98040";

        return implode("\n", $lines);
    }

    private function sendEmailReceipt(Order $order): array
    {
        $email = trim((string) ($order->customer_email ?? ''));
        if ($email === '') {
            return [
                'target'  => null,
                'sent'    => false,
                'driver'  => null,
                'message' => 'Email konsumen tidak diisi.',
            ];
        }

        $mailer = (string) config('mail.default', 'log');

        try {
            Mail::to($email)->send(new OrderInvoiceMail($order));

            if ($mailer === 'log') {
                return [
                    'target'  => $email,
                    'sent'    => true,
                    'driver'  => 'log',
                    'message' => 'Kode, tagihan, QRIS & rek BNI tercatat di log email server (isi SMTP di .env untuk pengiriman inbox langsung).',
                ];
            }

            return [
                'target'  => $email,
                'sent'    => true,
                'driver'  => $mailer,
                'message' => "Kode pesanan, tagihan, QRIS & rek BNI berhasil dikirim ke email {$email}.",
            ];
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email tagihan pesanan', [
                'order_code' => $order->order_code,
                'email'      => $email,
                'error'      => $e->getMessage(),
            ]);

            return [
                'target'  => $email,
                'sent'    => false,
                'driver'  => $mailer,
                'message' => 'Pengiriman email otomatis gagal (periksa pengaturan SMTP di backend/.env).',
            ];
        }
    }

    private function sendWhatsappReceipt(Order $order): array
    {
        $waTarget = $this->normalizeWhatsappNumber((string) $order->customer_phone);
        $messageText = $this->buildWhatsappReceiptText($order);
        $customerWaUrl = $waTarget !== ''
            ? 'https://wa.me/' . $waTarget . '?text=' . rawurlencode($messageText)
            : null;

        $token = trim((string) config('services.whatsapp.token', ''));
        $gatewayUrl = trim((string) config('services.whatsapp.gateway_url', ''));

        if ($waTarget === '') {
            return [
                'target'          => null,
                'sent'            => false,
                'driver'          => null,
                'customer_wa_url' => null,
                'qris_attached'   => false,
                'message'         => 'Nomor WhatsApp konsumen tidak valid.',
            ];
        }

        $qrisPath = public_path('images/qris-shoevive.jpg');
        $hasQrisFile = file_exists($qrisPath);

        if ($token !== '' && $gatewayUrl !== '') {
            try {
                $request = Http::timeout(10)->withHeaders(['Authorization' => $token]);

                if ($hasQrisFile) {
                    $response = $request
                        ->attach('file', file_get_contents($qrisPath), 'qris-shoevive.jpg')
                        ->post($gatewayUrl, [
                            'target'  => $waTarget,
                            'message' => $messageText,
                        ]);
                } else {
                    $response = $request->post($gatewayUrl, [
                        'target'  => $waTarget,
                        'message' => $messageText,
                    ]);
                }

                if ($response->successful()) {
                    return [
                        'target'          => $waTarget,
                        'sent'            => true,
                        'driver'          => 'gateway',
                        'customer_wa_url' => $customerWaUrl,
                        'qris_attached'   => $hasQrisFile,
                        'message'         => "Kode, tagihan" . ($hasQrisFile ? ", gambar QRIS" : "") . " & rek BNI berhasil dikirim otomatis ke WhatsApp (+{$waTarget}).",
                    ];
                }

                Log::warning('Gateway WhatsApp mengembalikan status gagal', [
                    'order_code' => $order->order_code,
                    'status'     => $response->status(),
                    'body'       => $response->body(),
                ]);
            } catch (Throwable $e) {
                Log::warning('Gagal menghubungi gateway WhatsApp', [
                    'order_code' => $order->order_code,
                    'error'      => $e->getMessage(),
                ]);
            }
        }

        return [
            'target'          => $waTarget,
            'sent'            => false,
            'driver'          => 'wa_link',
            'customer_wa_url' => $customerWaUrl,
            'qris_attached'   => false,
            'message'         => 'Gateway WhatsApp otomatis (WHATSAPP_GATEWAY_TOKEN) belum aktif; gunakan tombol Kirim WhatsApp dari Admin (pesan berisi Kode, Tagihan, Rekening BNI 1790564809 & link QRIS).',
        ];
    }
}
