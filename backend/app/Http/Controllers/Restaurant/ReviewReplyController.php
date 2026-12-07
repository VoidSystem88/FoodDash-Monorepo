<?php

namespace App\Http\Controllers\Restaurant;

use App\Http\Controllers\Controller;
use App\Models\Review;
use App\Models\ReviewReply;
use App\Notifications\ReviewRepliedNotification;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ReviewReplyController extends Controller
{
    public function store(Request $request, Review $review)
    {
        $restaurant = auth()->user()->restaurant;
        abort_unless($restaurant && $review->restaurant_id === $restaurant->id, 403);

        if ($review->replies()->exists()) {
            return back()->with('error', 'Naka-reply ka na sa review na ito.');
        }

        $data = $request->validate([
            'body' => 'required|string|min:5|max:1000',
        ]);

        $reply = ReviewReply::create([
            'review_id' => $review->id,
            'user_id' => auth()->id(),
            'body' => $data['body'],
        ]);

        try {
            $customer = $review->user;
            if ($customer) {
                $customer->notify(new ReviewRepliedNotification($reply));
            }
        } catch (\Throwable $e) {
            \Log::error('Failed to send review reply notification', [
                'reply_id' => $reply->id,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('success', 'Reply posted! Customer has been notified.');
    }

    public function index(Request $request)
    {
        $restaurant = auth()->user()->restaurant;

        $query = Review::with(['user', 'order', 'replies.user'])
            ->where('restaurant_id', $restaurant->id)
            ->published();

        if ($request->filled('rating')) {
            $query->where('rating', (int) $request->rating);
        }

        if ($request->filled('status')) {
            if ($request->status === 'replied') {
                $query->whereHas('replies');
            } elseif ($request->status === 'unreplied') {
                $query->whereDoesntHave('replies');
            }
        }

        $paginated = $query->mostRecent()->paginate(15)->withQueryString();

        $reviews = [
            'data' => collect($paginated->items())->map(function ($review) {
                $reply = $review->replies->first();

                return [
                    'id' => $review->id,
                    'order_id' => $review->order_id,
                    'rating' => (int) $review->rating,
                    'title' => $review->title,
                    'body' => $review->body,
                    'is_verified_purchase' => (bool) $review->is_verified_purchase,
                    'is_anonymous' => (bool) $review->is_anonymous,
                    'time_ago' => $review->time_ago,
                    'image_urls' => $review->has_photos ? $review->image_urls : [],
                    'user' => [
                        'name' => $review->displayReviewerName(),
                        'avatar_url' => $review->displayReviewerAvatarUrl(),
                        'avatar_color' => $review->displayReviewerAvatarColor(),
                        'initials' => $review->displayReviewerInitials(),
                    ],
                    'reply' => $reply ? [
                        'body' => $reply->body,
                        'created_at_human' => $reply->created_at
                            ? Carbon::parse($reply->created_at)->diffForHumans()
                            : 'just now',
                    ] : null,
                ];
            })->values(),
            'total' => $paginated->total(),
            'current_page' => $paginated->currentPage(),
            'last_page' => $paginated->lastPage(),
            'links' => $paginated->linkCollection()->map(fn ($l) => [
                'url' => $l['url'],
                'label' => $l['label'],
                'active' => $l['active'],
            ])->values(),
        ];

        $stats = [
            'total' => Review::where('restaurant_id', $restaurant->id)->published()->count(),
            'avg' => round(Review::where('restaurant_id', $restaurant->id)->published()->avg('rating') ?? 0, 1),
            'replied' => Review::where('restaurant_id', $restaurant->id)->published()->whereHas('replies')->count(),
            'unreplied' => Review::where('restaurant_id', $restaurant->id)->published()->whereDoesntHave('replies')->count(),
        ];

        return Inertia::render('Restaurant/Reviews', [
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'cover_image_url' => $restaurant->cover_image_url ?: null,
                'profile_image_url' => $restaurant->profile_image_url ?: null,
            ],
            'reviews' => $reviews,
            'stats' => $stats,
            'filters' => [
                'rating' => $request->rating ?? '',
                'status' => $request->status ?? '',
            ],
        ]);
    }
}
