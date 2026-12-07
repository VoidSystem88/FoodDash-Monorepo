<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Repohive Cloud AI Gateway Key
    |--------------------------------------------------------------------------
    |
    | Bearer API key generated in Repohive Cloud Developer Console (hbc_ai_...).
    |
    */

    'api_key' => env('REPOHIVE_AI_KEY'),

    /*
    |--------------------------------------------------------------------------
    | Gateway Base URL
    |--------------------------------------------------------------------------
    */

    'base_url' => env('REPOHIVE_AI_URL', 'https://apicloud.repohive.com/api/ai'),

    /*
    |--------------------------------------------------------------------------
    | Default Model
    |--------------------------------------------------------------------------
    |
    | Allowed models on Repohive AI Gateway (e.g. gpt-4o-mini, gpt-4o).
    |
    */

    'model' => env('REPOHIVE_AI_MODEL', 'gpt-4o-mini'),

    /*
    |--------------------------------------------------------------------------
    | Model Parameters
    |--------------------------------------------------------------------------
    */

    'max_tokens' => (int) env('REPOHIVE_AI_MAX_TOKENS', 2048),

    'temperature' => (float) env('REPOHIVE_AI_TEMPERATURE', 0.3),

    /*
    |--------------------------------------------------------------------------
    | Timeout (seconds)
    |--------------------------------------------------------------------------
    */

    'timeout' => (int) env('REPOHIVE_AI_TIMEOUT', 30),

    /*
    |--------------------------------------------------------------------------
    | Rate Limiting
    |--------------------------------------------------------------------------
    |
    | Max AI chat messages per customer per day.
    |
    */

    'daily_message_limit' => (int) env('REPOHIVE_AI_DAILY_LIMIT', 20),

];
