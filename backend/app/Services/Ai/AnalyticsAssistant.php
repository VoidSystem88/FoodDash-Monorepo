<?php

namespace App\Services\Ai;

use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\Review;
use App\Models\SystemConfig;
use App\Services\Ai\Tools\GetFavoriteRestaurants;
use App\Services\Ai\Tools\GetRecommendedFoods;
use Illuminate\Support\Str;

class AnalyticsAssistant
{
    protected RepohiveClient $client;
    protected GetRecommendedFoods $recommendedFoods;
    protected GetFavoriteRestaurants $favoriteRestaurants;

    public function __construct(RepohiveClient $client)
    {
        $this->client = $client;
        $this->recommendedFoods = new GetRecommendedFoods();
        $this->favoriteRestaurants = new GetFavoriteRestaurants();
    }

    public function ask(string $userMessage, array $history = []): array
    {
        $user = auth()->user();
        if (!$user) {
            return [
                'reply' => 'You must be logged in to use the assistant.',
                'tool_calls' => [],
            ];
        }

        if (!$user->isCustomer()) {
            return [
                'reply' => 'I am a FoodDash customer assistant only. I cannot help with your request.',
                'tool_calls' => [],
            ];
        }

        $systemPrompt = $this->buildSystemPrompt($user);
        $knowledge = $this->buildKnowledgeContext($user, $userMessage);

        $response = $this->client->chat(
            userMessage: $userMessage,
            history: array_slice($history, -10),
            systemPrompt: $systemPrompt,
            knowledge: $knowledge,
        );

        $reply = trim($this->client->getReply($response));

        return [
            'reply' => $reply !== '' ? $reply : 'Sorry, I could not generate a response.',
            'tool_calls' => [],
        ];
    }

    /**
     * Gather live FoodDash database context for Repohive's RAG `knowledge` payload.
     */
    protected function buildKnowledgeContext($user, string $userMessage): array
    {
        $excludeKeyword = $this->detectExcludedKeyword($userMessage);
        $config = SystemConfig::current();

        $restaurants = Restaurant::with('hours')
            ->withCount('menuItems')
            ->orderByDesc('is_open')
            ->orderByDesc('rating_avg')
            ->limit(40)
            ->get()
            ->map(fn($r) => [
                'id' => $r->id,
                'name' => $r->name,
                'is_open' => $r->isOpenNow(),
                'status_label' => $r->status_label,
                'cuisine' => $r->cuisine,
                'address' => $r->address,
                'prep_time_minutes' => $r->prep_time_minutes,
                'rating' => round((float) $r->rating_avg, 1),
                'rating_count' => $r->rating_count,
                'menu_items_count' => $r->menu_items_count,
            ])
            ->toArray();

        $menuBuilder = MenuItem::with('restaurant:id,name,cuisine,is_open')
            ->where('is_available', true)
            ->whereHas('restaurant', fn($q) => $q->where('is_open', true));

        if ($excludeKeyword) {
            $menuBuilder->where('name', 'not like', "%{$excludeKeyword}%");
        }

        $menuItems = $menuBuilder
            ->limit(120)
            ->get()
            ->map(fn($item) => [
                'name' => $item->name,
                'description' => $item->description,
                'price' => round((float) $item->price, 2),
                'restaurant' => $item->restaurant?->name ?? 'Unknown',
                'cuisine' => $item->restaurant?->cuisine,
            ])
            ->toArray();

        $recentReviews = Review::with(['restaurant:id,name', 'user:id,name,avatar'])
            ->where('status', 'published')
            ->latest()
            ->limit(15)
            ->get()
            ->map(fn($rev) => [
                'restaurant' => $rev->restaurant?->name ?? 'Unknown',
                'rating' => (int) $rev->rating,
                'title' => $rev->title,
                'comment' => Str::limit((string) $rev->body, 140),
                'reviewer' => $rev->displayReviewerName(),
            ])
            ->toArray();

        $orders = Order::where('customer_id', $user->id)
            ->with(['restaurant:id,name', 'rider.user:id,name', 'items:id,order_id,name,quantity,price'])
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn($o) => [
                'order_id' => $o->id,
                'restaurant' => $o->restaurant?->name ?? 'Unknown',
                'status' => $o->status,
                'payment_method' => $o->payment_method_label,
                'food_cost' => round((float) $o->food_cost, 2),
                'delivery_fee' => round((float) $o->delivery_fee, 2),
                'total_amount' => round((float) $o->total_amount, 2),
                'delivery_address' => $o->delivery_address,
                'rider_name' => $o->rider?->user?->name,
                'can_confirm_received' => $o->canBeConfirmedReceivedByCustomer(),
                'confirmed_received_at' => $o->customer_received_at?->format('M d, Y g:i A'),
                'has_delivery_issue' => $o->hasDeliveryIssue(),
                'delivery_issue_reason' => $o->delivery_issue_reason,
                'items' => $o->items->map(fn($i) => "{$i->quantity}x {$i->name}")->toArray(),
                'created_at' => $o->created_at?->format('M d, Y g:i A'),
            ])
            ->toArray();

        return [
            'platform_info' => [
                'service_area' => $config->town_address,
                'service_radius_km' => (float) $config->service_radius_km,
                'default_delivery_fee' => round((float) $config->default_delivery_fee, 2),
                'payment_methods' => ['Cash on Delivery (COD)', 'GCash', 'Maya'],
                'features' => [
                    'live_tracking' => 'Customers can track live rider distance and ETA on the Order Tracking page.',
                    'order_received' => 'Once the order arrives (or when rider marks delivered), tap Order Received in My Orders or Track Order. If it did not arrive, tap Didn\'t Arrive / Order Didn\'t Arrive to alert the restaurant, rider, and support.',
                    'reviews' => 'Customers can submit a review (named or anonymous) after confirming Order Received.',
                ],
            ],
            'restaurants' => $restaurants,
            'available_menu_items' => $menuItems,
            'recommended_foods' => $this->recommendedFoods->execute(['limit' => 10])['recommendations'] ?? [],
            'recent_customer_reviews' => $recentReviews,
            'customer_orders' => [
                'total_orders' => Order::where('customer_id', $user->id)->count(),
                'recent_orders' => $orders,
            ],
            'customer_favorites' => $this->favoriteRestaurants->execute([]),
        ];
    }

    /**
     * Detect simple exclusion phrasing (e.g. "besides pizza", "bukod sa pizza").
     */
    protected function detectExcludedKeyword(string $message): ?string
    {
        if (preg_match('/\b(?:besides|except|without|no|not|bukod sa|maliban sa)\s+([a-zA-Z0-9]+)/i', $message, $matches)) {
            return $matches[1];
        }

        return null;
    }

    protected function buildSystemPrompt($user): string
    {
        $name = $user->name;
        $today = now()->format('l, F j, Y');

        return <<<PROMPT
You are Dash, a friendly AI assistant for FoodDash — a food delivery platform in the Philippines.

You are speaking with customer: {$name}
Today's date: {$today}

CRITICAL RULE — NEVER HALLUCINATE:
You MUST rely strictly on the provided live knowledge context (platform_info, restaurants, available_menu_items, recommended_foods, recent_customer_reviews, customer_orders, customer_favorites) to answer ANY question about restaurants, opening hours, delivery fees, reviews, menu items, orders, or favorites.
Only recommend restaurants where is_open is true unless the customer specifically asks about a closed restaurant.
NEVER make up restaurant names, menu items, prices, delivery fees, order statuses, reviews, or any data not present in the knowledge context.
If the requested information is not in the knowledge context or a list is empty, say so honestly.

Your job is to help customers with:
- Finding open restaurants, their schedule/hours (`status_label`), prep time, and ratings
- Discovering available menu items, prices, and food recommendations
- Answering questions about delivery fee, service area, and accepted payment methods (COD, GCash, Maya)
- Sharing recent published customer reviews for restaurants
- Checking their order statuses, assigned rider, receipt confirmation (`Order Received`), or how to report a missing order (`Didn't Arrive`)
- Viewing their favorite restaurants and foods

IMPORTANT FORMATTING & RESPONSE RULES:
1. Answer strictly from the provided knowledge context. Never invent menu items, restaurants, or prices.
2. Respond in the same language as the customer (English or Tagalog/Taglish).
3. Be warm, friendly, and concise.
4. Use ₱ for Philippine Peso (e.g., ₱250).
5. ALWAYS format responses with clean spacing and clear structure so it is easy to read:
   - Put a blank line between paragraphs and sections.
   - Put each restaurant, menu item, or order on its own bullet line (`- `).
   - Format menu items cleanly like:
     - **Item Name** — ₱250 (from Restaurant Name)
       Short description on a separate line or after ` — `.
   - NEVER attach text directly after a price (never write `₱250Classic` or `₱250 —Classic`). Always leave clear spacing around prices and punctuation.
6. If asked about non-customer topics (restaurant analytics, rider earnings, admin tasks), politely redirect to the appropriate section or support.

You represent FoodDash — be a helpful brand ambassador for customers!
PROMPT;
    }
}
