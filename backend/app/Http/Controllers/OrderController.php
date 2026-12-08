<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

use App\Models\Order;
use App\Models\Service;
use App\Services\OrderNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    /**
     * POST /api/orders
     * Membuat pesanan cuci sepatu baru dan mengirim kode & tagihan ke WA/Email konsumen.
     */
    public function store(Request $request, OrderNotificationService $notifier): JsonResponse
    {
        $validated = $request->validate([
            'customer_name'  => 'required|string|max:255',
            'customer_phone' => 'required|string|max:30',
            'customer_email' => 'nullable|email|max:255',
            'service_id'     => 'required|exists:services,id',
            'shoe_brand'     => 'nullable|string|max:100',
            'shoe_model'     => 'nullable|string|max:100',
            'shoe_color'     => 'nullable|string|max:100',
            'shoe_size'      => 'nullable|string|max:20',
            'shoe_details'   => 'nullable|string',
            'notes'          => 'nullable|string',
        ]);

        $service = Service::findOrFail($validated['service_id']);

        // Generate unique Order Code: SL-YYYYMMDD-XXXX
        $dateCode = now()->format('Ymd');
        do {
            $randomSuffix = Str::upper(Str::random(4));
            $orderCode = "SL-{$dateCode}-{$randomSuffix}";
        } while (Order::where('order_code', $orderCode)->exists());

        // Estimate ready date (default +2 days)
        $estimatedReadyAt = now()->addDays(2);

        $order = Order::create([
            'order_code'         => $orderCode,
            'customer_name'      => trim($validated['customer_name']),
            'customer_phone'     => trim($validated['customer_phone']),
            'customer_email'     => $validated['customer_email'] ?? null,
            'service_id'         => $service->id,
            'shoe_brand'         => $validated['shoe_brand'] ?? null,
            'shoe_model'         => $validated['shoe_model'] ?? null,
            'shoe_color'         => $validated['shoe_color'] ?? null,
            'shoe_size'          => $validated['shoe_size'] ?? null,
            'shoe_details'       => $validated['shoe_details'] ?? null,
            'notes'              => $validated['notes'] ?? null,
            'total_price'        => $service->price,
            'status'             => 'queued',
            'payment_status'     => 'unpaid',
            'estimated_ready_at' => $estimatedReadyAt,
        ]);

        $order->load('service');

        $notifications = $notifier->sendOrderReceipt($order);
        $order->refresh()->load('service');

        return response()->json([
            'success'       => true,
            'message'       => 'Pesanan berhasil dibuat dengan kode ' . $orderCode,
            'data'          => $order,
            'notifications' => $notifications,
        ], 201);
    }

    /**
     * GET /api/orders/{identifier}
     * Melacak pesanan dengan verifikasi Kode Pesanan dan Nama Konsumen.
     */
    public function show(Request $request, string $identifier): JsonResponse
    {
        $orderCode = trim($identifier);
        $customerName = trim((string) ($request->query('name') ?? $request->query('customer_name') ?? ''));

        if ($orderCode === '' || $customerName === '') {
            return response()->json([
                'success' => false,
                'message' => 'Kode pesanan dan nama konsumen wajib diisi untuk melacak pesanan.',
            ], 422);
        }

        $normalize = static fn (string $value): string => mb_strtolower(preg_replace('/\s+/', ' ', trim($value)) ?? '');

        // Cari berdasarkan order_code (case-insensitive)
        $order = Order::with('service')
            ->whereRaw('LOWER(order_code) = ?', [mb_strtolower($orderCode)])
            ->latest()
            ->first();

        if (!$order || $normalize($order->customer_name) !== $normalize($customerName)) {
            return response()->json([
                'success' => false,
                'message' => 'Pesanan tidak ditemukan. Pastikan Kode Pesanan dan Nama Konsumen sesuai dengan data saat pemesanan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data pesanan berhasil ditemukan',
            'data'    => $order,
        ]);
    }
}
