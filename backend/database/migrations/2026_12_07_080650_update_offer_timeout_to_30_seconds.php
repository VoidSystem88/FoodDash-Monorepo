<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Kung may column na offer_timeout_seconds, i-update sa 30
        if (Schema::hasColumn('system_configs', 'offer_timeout_seconds')) {
            DB::table('system_configs')->update(['offer_timeout_seconds' => 30]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('system_configs', 'offer_timeout_seconds')) {
            DB::table('system_configs')->update(['offer_timeout_seconds' => 180]);
        }
    }
};