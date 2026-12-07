<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->string('auth_right_cover_path')->nullable()->after('auth_right_color');
            $table->string('auth_right_logo_path')->nullable()->after('auth_right_cover_path');
        });
    }

    public function down(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->dropColumn([
                'auth_right_cover_path',
                'auth_right_logo_path',
            ]);
        });
    }
};
