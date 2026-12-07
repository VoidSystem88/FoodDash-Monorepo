<?php

namespace App\Services\Ai;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RepohiveClient
{
    /**
     * Send a chat request to the Repohive Cloud AI Gateway (/api/ai/chat).
     *
     * @param  string       $userMessage   Current user prompt
     * @param  array        $history       Prior conversation turns [{role, content}]
     * @param  string       $systemPrompt  System instructions for this request
     * @param  array|string $knowledge     Dynamic knowledge context (RAG)
     * @param  string|null  $model         Optional model override
     * @return array                       Decoded JSON response from Repohive
     *
     * @throws \Exception
     */
    public function chat(
        string $userMessage,
        array $history = [],
        string $systemPrompt = '',
        array|string $knowledge = '',
        ?string $model = null
    ): array {
        $apiKey = config('repohive.api_key');

        if (empty($apiKey)) {
            throw new \Exception('Repohive AI key is not configured. Set REPOHIVE_AI_KEY in your .env file.');
        }

        $endpoint = rtrim((string) config('repohive.base_url', 'https://apicloud.repohive.com/api/ai'), '/') . '/chat';

        $payload = [
            'model' => $model ?? config('repohive.model', 'gpt-4o-mini'),
            'temperature' => config('repohive.temperature', 0.3),
            'max_tokens' => config('repohive.max_tokens', 2048),
        ];

        if ($systemPrompt !== '') {
            $payload['system_prompt'] = $systemPrompt;
        }

        if ($knowledge !== '' && $knowledge !== []) {
            $payload['knowledge'] = is_string($knowledge)
                ? $knowledge
                : json_encode($knowledge, JSON_UNESCAPED_UNICODE);
        }

        $normalizedHistory = array_values(array_filter(array_map(function ($msg) {
            if (!isset($msg['role'], $msg['content'])) {
                return null;
            }
            if (!in_array($msg['role'], ['user', 'assistant', 'system'], true)) {
                return null;
            }

            return [
                'role' => $msg['role'],
                'content' => (string) $msg['content'],
            ];
        }, $history)));

        if (empty($normalizedHistory)) {
            $payload['message'] = $userMessage;
        } else {
            $payload['messages'] = array_merge($normalizedHistory, [
                ['role' => 'user', 'content' => $userMessage],
            ]);
        }

        try {
            $response = Http::withToken($apiKey)
                ->timeout((int) config('repohive.timeout', 30))
                ->acceptJson()
                ->asJson()
                ->post($endpoint, $payload);

            // Fallback if gateway requires `message` alongside `messages`
            if ($response->status() === 422 && isset($payload['messages']) && !isset($payload['message'])) {
                $payload['messages'] = $normalizedHistory;
                $payload['message'] = $userMessage;

                $response = Http::withToken($apiKey)
                    ->timeout((int) config('repohive.timeout', 30))
                    ->acceptJson()
                    ->asJson()
                    ->post($endpoint, $payload);
            }

            if ($response->failed()) {
                Log::error('Repohive AI API error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                throw new \Exception(
                    'Repohive AI request failed: ' . $response->status() . ' — ' . $response->body()
                );
            }

            $json = $response->json();

            if (!is_array($json) || (($json['success'] ?? true) === false)) {
                $err = is_array($json) ? ($json['message'] ?? $json['error'] ?? 'Unknown AI error') : 'Invalid JSON response';
                Log::error('Repohive AI gateway rejected request', ['response' => $json]);
                throw new \Exception('Repohive AI error: ' . $err);
            }

            return $json;

        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            Log::error('Repohive AI connection timeout', ['error' => $e->getMessage()]);
            throw new \Exception('Connection to Repohive AI timed out. Please try again.');

        } catch (\Throwable $e) {
            Log::error('Repohive AI client error', [
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }

    /**
     * Extract the assistant's reply text from the gateway response.
     */
    public function getReply(array $response): string
    {
        return (string) (
            $response['message']
            ?? $response['data']['message']
            ?? $response['reply']
            ?? $response['choices'][0]['message']['content']
            ?? ''
        );
    }
}
