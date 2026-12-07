<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('rider_delivered_at')->nullable()->after('verified_pickup_at');
            $table->timestamp('customer_received_at')->nullable()->after('rider_delivered_at');
            $table->timestamp('delivery_issue_reported_at')->nullable()->after('customer_received_at');
            $table->string('delivery_issue_reason', 500)->nullable()->after('delivery_issue_reported_at');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'rider_delivered_at',
                'customer_received_at',
                'delivery_issue_reported_at',
                'delivery_issue_reason',
            ]);
        });
    }
};
