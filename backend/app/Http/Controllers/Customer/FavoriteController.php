<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Favorite;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Inertia\Inertia;

class FavoriteController extends Controller
{
    /**
     * Favorites page — list ng lahat ng favorite restaurants at foods.
     */
    public function index()
    {
        $user = auth()->user();

        $favorites = $user->favoriteRestaurants()
            ->where('is_open', true)
            ->withCount('menuItems')
            ->latest('favorites.created_at')
            ->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'name' => $r->name,
                'address' => $r->address,
                'cover_image_url' => $r->cover_image_url,
            ])->values();

        $favoriteFoods = $user->favoriteFoods()
            ->with(['restaurant'])
            ->latest('favorite_foods.created_at')
            ->get()
            ->map(fn ($f) => [
                'id' => $f->id,
                'name' => $f->name,
                'price' => (float) $f->price,
                'image_url' => $f->image_url,
                'restaurant_id' => $f->restaurant_id,
                'restaurant_name' => $f->restaurant?->name ?? 'Restaurant',
            ])->values();

        return Inertia::render('Customer/Favorites', compact('favorites', 'favoriteFoods'));
    }

    /**
     * Toggle favorite restaurant (AJAX).
     */
    public function toggle(Request $request, Restaurant $restaurant)
    {
        $user = auth()->user();

        $existing = Favorite::where('user_id', $user->id)
            ->where('restaurant_id', $restaurant->id)
            ->first();

        if ($existing) {
            $existing->delete();
            $isFavorite = false;
        } else {
            Favorite::create([
                'user_id' => $user->id,
                'restaurant_id' => $restaurant->id,
            ]);
            $isFavorite = true;
        }

        return response()->json([
            'ok' => true,
            'is_favorite' => $isFavorite,
            'count' => $user->favorites()->count(),
        ]);
    }
}