<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderInvoiceMail extends Mailable
{
    use Queueable, SerializesModels;

    public Order $order;
    public string $trackingUrl;

    public function __construct(Order $order)
    {
        $this->order = $order->loadMissing('service');
        $frontendUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:3000')), '/');
        $this->trackingUrl = $frontendUrl . '/order-tracking?code=' . urlencode($order->order_code) . '&name=' . urlencode($order->customer_name);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[shoeVive] Kode Pesanan & Tagihan {$this->order->order_code}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.order-invoice',
        );
    }
}
