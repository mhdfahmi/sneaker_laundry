<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->enum('payment_status', ['unpaid', 'paid'])->default('unpaid')->after('status');
            $table->string('payment_method', 50)->nullable()->after('payment_status');
            $table->timestamp('paid_at')->nullable()->after('payment_method');
            $table->timestamp('invoice_sent_at')->nullable()->after('paid_at');
        });

        // Tandai pesanan lampau yang sudah selesai (completed) sebagai sudah dibayar
        DB::table('orders')
            ->where('status', 'completed')
            ->update([
                'payment_status' => 'paid',
                'payment_method' => 'qris',
                'paid_at'        => DB::raw('updated_at'),
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['payment_status', 'payment_method', 'paid_at', 'invoice_sent_at']);
        });
    }
};
