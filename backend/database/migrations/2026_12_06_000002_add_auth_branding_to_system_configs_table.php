<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->string('auth_cover_path')->nullable()->after('dark_logo_path');
            $table->string('auth_logo_path')->nullable()->after('auth_cover_path');
            $table->string('auth_headline')->nullable()->after('auth_logo_path');
            $table->string('auth_subheadline', 500)->nullable()->after('auth_headline');
        });
    }

    public function down(): void
    {
        Schema::table('system_configs', function (Blueprint $table) {
            $table->dropColumn([
                'auth_cover_path',
                'auth_logo_path',
                'auth_headline',
                'auth_subheadline',
            ]);
        });
    }
};
