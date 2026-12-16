<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\SystemConfig;
use Illuminate\Http\Request;
use Inertia\Inertia;

class RestaurantController extends Controller
{
    public function index(Request $request)
    {
        // I-load LAHAT ng restaurants, pero i-sort: open muna, closed pagkatapos
        $query = Restaurant::withCount('menuItems')
            ->orderByDesc('is_open')  // Open first
            ->orderBy('name');        // Then alphabetical

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%");
            });
        }

        if ($request->filled('cuisine')) {
            $query->where('cuisine', $request->cuisine);
        }

        $user = auth()->user();
        $favIds = $user
            ? $user->favorites()->pluck('restaurant_id')->flip()
            : collect();

        $restaurants = $query->get()->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->name,
            'address' => $r->address,
            'cuisine' => $r->cuisine,
            'display_badge' => $r->display_badge,
            'cover_image_url' => $r->cover_image_url,
            'profile_image_url' => $r->profile_image_url,
            'rating_avg' => (float) $r->rating_avg,
            'rating_count' => (int) $r->rating_count,
            'menu_items_count' => (int) $r->menu_items_count,
            'is_favorited' => $favIds->has($r->id),
            'is_open_now' => $r->isOpenNow(),       // <--- IDINAGDAG
            'status_label' => $r->status_label,     // <--- IDINAGDAG
        ]);

        $cuisines = Restaurant::whereNotNull('cuisine')
            ->distinct()
            ->orderBy('cuisine')
            ->pluck('cuisine')
            ->values();

        return Inertia::render('Customer/Restaurants', [
            'restaurants' => $restaurants,
            'cuisines' => $cuisines,
            'filters' => [
                'search' => $request->input('search', ''),
                'cuisine' => $request->input('cuisine', ''),
            ],
        ]);
    }
public function randomMenuItems()
{
    $items = \App\Models\MenuItem::with('restaurant')
        ->where('is_available', true)
        ->whereHas('restaurant', function ($q) {
            $q->where('is_open', true);
        })
        ->inRandomOrder()
        ->limit(8)
        ->get()
        ->map(function ($item) {
            return [
                'id' => $item->id,
                'name' => $item->name,
                'description' => $item->description,
                'price' => (float) $item->price,
                'image_url' => $item->image_url,
                'restaurant_name' => $item->restaurant->name ?? '',
                'restaurant_url' => $item->restaurant
                    ? route('customer.restaurants.show', $item->restaurant)
                    : '#',
            ];
        });

    return response()->json(['items' => $items]);
}
    public function show(Restaurant $restaurant)
    {
        $restaurant->refresh();

        $restaurant->load(['menuItems' => function ($q) {
            $q->where('is_available', true);
        }]);

        $user = auth()->user();
        $favFoodIds = $user
            ? $user->favoriteFoods()->pluck('menu_items.id')->flip()
            : collect();

        $reviews = $restaurant->reviews()
            ->with(['user', 'replies.user', 'votes'])
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(function ($rev) use ($user) {
                $userVote = $user
                    ? $rev->votes->firstWhere('user_id', $user->id)?->vote_type
                    : null;

                return [
                    'id' => $rev->id,
                    'user_id' => $rev->is_anonymous ? null : $rev->user_id,
                    'is_own_review' => $user ? $rev->user_id === $user->id : false,
                    'is_anonymous' => (bool) $rev->is_anonymous,
                    'user_name' => $rev->displayReviewerName(),
                    'rating' => (int) $rev->rating,
                    'title' => $rev->title,
                    'body' => $rev->body,
                    'helpful_count' => (int) $rev->helpful_count,
                    'not_helpful_count' => (int) $rev->not_helpful_count,
                    'user_vote' => $userVote,
                    'created_at_human' => $rev->created_at?->diffForHumans(),
                    'replies' => $rev->replies->map(fn ($rep) => [
                        'id' => $rep->id,
                        'body' => $rep->body,
                    ])->values(),
                ];
            });

        return Inertia::render('Customer/RestaurantShow', [
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'address' => $restaurant->address,
                'cuisine' => $restaurant->cuisine,
                'display_badge' => $restaurant->display_badge,
                'cover_image_url' => $restaurant->cover_image_url,
                'profile_image_url' => $restaurant->profile_image_url,
                'rating_avg' => (float) $restaurant->rating_avg,
                'rating_count' => (int) $restaurant->rating_count,
                'prep_time_minutes' => $restaurant->prep_time_minutes,
                'is_open_now' => $restaurant->isOpenNow(),
                'status_label' => $restaurant->status_label,
                'is_favorited' => $user ? $user->hasFavorited($restaurant) : false,
            ],
            'menuItems' => $restaurant->menuItems->map(fn ($item) => [
                'id' => $item->id,
                'name' => $item->name,
                'description' => $item->description,
                'price' => (float) $item->price,
                'image_url' => $item->image_url,
                'is_favorited' => $favFoodIds->has($item->id),
            ])->values(),
            'reviews' => $reviews->values(),
        ]);
    }

    public function nearby(Request $request)
    {
        $config = SystemConfig::current();
        $lat = is_numeric($request->query('lat')) ? (float) $request->query('lat') : (float) ($config->town_center_lat ?? 8.4822);
        $lng = is_numeric($request->query('lng')) ? (float) $request->query('lng') : (float) ($config->town_center_lng ?? 124.6472);
        $radiusKm = is_numeric($request->query('radius_km'))
            ? max(0.5, min(25.0, (float) $request->query('radius_km')))
            : 5.0;

        $haversine = function (float $lat1, float $lng1, float $lat2, float $lng2): float {
            $earthKm = 6371.0;
            $dLat = deg2rad($lat2 - $lat1);
            $dLng = deg2rad($lng2 - $lng1);
            $a = sin($dLat / 2) ** 2
                + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
            return $earthKm * 2 * atan2(sqrt($a), sqrt(max(0.0, 1 - $a)));
        };

        $stores = Restaurant::with(['user:id,status', 'hours'])
            ->withCount(['menuItems' => fn ($q) => $q->where('is_available', true)])
            ->whereHas('user', fn ($q) => $q->where('status', 'approved'))
            ->where('is_open', true)
            ->whereNotNull('latitude')
            ->whereNotNull('longitude')
            ->get()
            ->filter(fn ($r) => ((float) $r->latitude !== 0.0 || (float) $r->longitude !== 0.0) && $r->isOpenNow())
            ->map(function ($r) use ($lat, $lng, $haversine) {
                $rLat = (float) $r->latitude;
                $rLng = (float) $r->longitude;
                $distanceKm = $haversine($lat, $lng, $rLat, $rLng);
                $prep = (int) ($r->prep_time_minutes ?: 15);
                $etaMin = max(10, (int) round($prep + ($distanceKm / 25.0) * 60));

                return [
                    'id' => $r->id,
                    'name' => $r->name,
                    'address' => $r->address,
                    'cuisine' => $r->cuisine,
                    'display_badge' => $r->display_badge,
                    'profile_image_url' => $r->profile_image_url,
                    'latitude' => $rLat,
                    'longitude' => $rLng,
                    '_raw_distance' => $distanceKm,
                    'distance_km' => round($distanceKm, 2),
                    'eta_min' => $etaMin,
                    'rating_avg' => round((float) $r->rating_avg, 1),
                    'rating_count' => (int) $r->rating_count,
                    'menu_items_count' => (int) $r->menu_items_count,
                    'status_label' => $r->status_label,
                    'url' => route('customer.restaurants.show', $r),
                ];
            })
            ->filter(fn ($s) => $s['_raw_distance'] <= $radiusKm)
            ->sortBy('_raw_distance')
            ->map(function ($s) {
                unset($s['_raw_distance']);
                return $s;
            })
            ->values();

        return response()->json([
            'center' => ['lat' => $lat, 'lng' => $lng],
            'radius_km' => $radiusKm,
            'count' => $stores->count(),
            'stores' => $stores,
        ]);
    }
}