<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->string('auth_kicker', 80)->nullable()->after('auth_logo_path');
            $table->string('auth_left_color', 20)->nullable()->after('auth_subheadline');
            $table->string('auth_right_color', 20)->nullable()->after('auth_left_color');
            $table->unsignedTinyInteger('auth_overlay_opacity')->nullable()->after('auth_right_color');
        });
    }

    public function down(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->dropColumn([
                'auth_kicker',
                'auth_left_color',
                'auth_right_color',
                'auth_overlay_opacity',
            ]);
        });
    }
};
