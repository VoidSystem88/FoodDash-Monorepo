<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use Illuminate\Http\Request;

class RestaurantReviewController extends Controller
{
    public function index(Restaurant $restaurant)
    {
        $reviews = $restaurant->reviews()
            ->with(['user', 'replies.user'])
            ->orderByDesc('created_at')
            ->paginate(10);

        $reviews->getCollection()->transform(function ($review) {
            if ($review->is_anonymous) {
                $review->setRelation('user', null);
                $review->setAttribute('user_id', null);
                $review->setAttribute('display_name', 'Anonymous');
            } else {
                $review->setAttribute('display_name', $review->user?->name ?? 'Customer');
            }

            return $review;
        });

        return response()->json([
            'reviews' => $reviews,
        ]);
    }
}