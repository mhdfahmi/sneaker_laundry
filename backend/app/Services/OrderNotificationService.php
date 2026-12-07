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
    /**
     * Kirim kode pesanan & rincian tagihan ke Email dan WhatsApp konsumen.
     */
    public function sendOrderReceipt(Order $order): array
    {
        $order->loadMissing('service');

        return [
            'email'    => $this->sendEmailReceipt($order),
            'whatsapp' => $this->sendWhatsappReceipt($order),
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
     * Susun teks tagihan & kode pesanan untuk dikirim via WhatsApp ke konsumen.
     */
    public function buildWhatsappReceiptText(Order $order): string
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
        $trackingUrl = $frontendUrl . '/order-tracking?code=' . urlencode($order->order_code) . '&name=' . urlencode($order->customer_name);

        $serviceName = $order->service?->name ?? 'Layanan Cuci Sepatu';
        $shoeInfo = trim(($order->shoe_brand ?? '') . ' ' . ($order->shoe_model ?? '')) ?: '-';
        $totalFormatted = 'Rp ' . number_format((float) $order->total_price, 0, ',', '.');
        $estimatedDate = $order->estimated_ready_at ? $order->estimated_ready_at->format('d M Y') : '-';

        return implode("\n", [
            "Halo *{$order->customer_name}* 👋",
            "Terima kasih telah melakukan booking di *shoeVive Studio*.",
            "",
            "Berikut rincian pesanan & tagihan Anda:",
            "• *Kode Pesanan:* {$order->order_code}",
            "• *Nama Konsumen:* {$order->customer_name}",
            "• *Layanan:* {$serviceName}",
            "• *Sepatu:* {$shoeInfo}",
            "• *Estimasi Selesai:* {$estimatedDate}",
            "• *Total Tagihan:* {$totalFormatted}",
            "",
            "Untuk memantau proses sepatu sampai mana, masukkan *Kode Pesanan* dan *Nama Konsumen* pada tautan berikut:",
            $trackingUrl,
            "",
            "Butuh bantuan? Hubungi admin shoeVive di +62 895-3293-98040.",
        ]);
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
                    'message' => 'Tagihan & kode pesanan berhasil dibuat ke email log server (isi konfigurasi SMTP di .env untuk pengiriman inbox email langsung).',
                ];
            }

            return [
                'target'  => $email,
                'sent'    => true,
                'driver'  => $mailer,
                'message' => "Kode pesanan & tagihan berhasil dikirim ke email {$email}.",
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
                'message'         => 'Nomor WhatsApp konsumen tidak valid.',
            ];
        }

        if ($token !== '' && $gatewayUrl !== '') {
            try {
                $response = Http::timeout(8)
                    ->withHeaders(['Authorization' => $token])
                    ->post($gatewayUrl, [
                        'target'  => $waTarget,
                        'message' => $messageText,
                    ]);

                if ($response->successful()) {
                    return [
                        'target'          => $waTarget,
                        'sent'            => true,
                        'driver'          => 'gateway',
                        'customer_wa_url' => $customerWaUrl,
                        'message'         => "Kode pesanan & tagihan berhasil dikirim langsung ke WhatsApp (+{$waTarget}).",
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
            'message'         => 'Gateway WhatsApp otomatis (WHATSAPP_GATEWAY_TOKEN) belum dikonfigurasi; gunakan tombol kirim tagihan ke WhatsApp konsumen.',
        ];
    }
}
