<?php

namespace App\Http\Controllers\Restaurant;

use App\Http\Controllers\Controller;
use App\Jobs\FindRiderForOrder;
use App\Models\Order;
use App\Models\SystemConfig;
use App\Notifications\OrderStatusNotification;
use App\Events\OrderStatusUpdated;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class OrderController extends Controller
{
    public function dashboard()
    {
        $restaurant = auth()->user()->restaurant;

        $activeStatuses = [
            'received',
            'confirmed',
            'preparing',
            'ready_for_pickup',
            'finding_rider',
            'rider_assigned',
            'picked_up',
            'out_for_delivery',
        ];

        $ordersCollection = Order::with(['customer', 'rider.user', 'items'])
            ->where('restaurant_id', $restaurant->id)
            ->where(function ($q) use ($activeStatuses) {
                $q->whereIn('status', $activeStatuses)
                    ->orWhere(function ($dispute) {
                        $dispute->whereNotNull('delivery_issue_reported_at')
                            ->whereNull('customer_received_at');
                    });
            })
            ->orderByRaw("FIELD(status, 
                'received', 
                'confirmed', 
                'preparing', 
                'ready_for_pickup', 
                'finding_rider', 
                'rider_assigned', 
                'picked_up', 
                'out_for_delivery',
                'delivered'
            )")
            ->latest()
            ->get();

        $orders = $ordersCollection->map(fn ($order) => [
            'id' => $order->id,
            'status' => $order->status,
            'created_at_human' => $order->created_at
                ? Carbon::parse($order->created_at)->diffForHumans()
                : null,
            'items_count' => $order->items->count(),
            'items' => $order->items->map(fn ($i) => [
                'id' => $i->id,
                'name' => $i->name,
                'quantity' => (int) $i->quantity,
            ])->values(),
            'total_amount' => (float) $order->total_amount,
            'is_external_order' => (bool) $order->is_external_order,
            'customer_name' => $order->customer?->name ?? null,
            'delivery_address' => $order->delivery_address,
            'rider_name' => $order->rider?->user?->name ?? null,
            'restaurant_marked_ready_at' => $order->restaurant_marked_ready_at
                ? Carbon::parse($order->restaurant_marked_ready_at)->diffForHumans()
                : null,
            'verified_pickup_at' => $order->verified_pickup_at
                ? Carbon::parse($order->verified_pickup_at)->format('M d, Y · g:i A')
                : null,
            'has_delivery_issue' => $order->hasDeliveryIssue(),
            'delivery_issue_reason' => $order->delivery_issue_reason,
            'delivery_issue_reported_at_human' => $order->delivery_issue_reported_at
                ? Carbon::parse($order->delivery_issue_reported_at)->diffForHumans()
                : null,
        ])->values();

        // Kunin ang rating mula sa reviews table (pareho sa Reviews page)
        $avgRating = \App\Models\Review::where('restaurant_id', $restaurant->id)
            ->published()
            ->avg('rating');

        $totalRatings = \App\Models\Review::where('restaurant_id', $restaurant->id)
            ->published()
            ->count();

        $pendingCount = Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'received')
            ->count();

        $todayOrders = Order::where('restaurant_id', $restaurant->id)
            ->whereDate('created_at', today())
            ->count();

        $todaySales = (float) Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'delivered')
            ->whereDate('created_at', today())
            ->sum('food_cost');

        $ratingStats = [
            'avg' => $avgRating ? round($avgRating, 1) : null,
            'total' => $totalRatings,
            'pending' => $pendingCount,
            'today_orders' => $todayOrders,
            'today_sales' => $todaySales,
        ];

        return Inertia::render('Restaurant/Dashboard', [
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'is_open' => (bool) $restaurant->is_open,
                'cover_image_url' => $restaurant->cover_image_url ?: null,
                'profile_image_url' => $restaurant->profile_image_url ?: null,
                'display_badge' => $restaurant->display_badge ?: null,
            ],
            'orders' => $orders,
            'ratingStats' => $ratingStats,
        ]);
    }

    public function confirm(Request $request, Order $order)
    {
        $restaurant = auth()->user()->restaurant;
        abort_unless($order->restaurant_id === $restaurant->id, 403);
        abort_unless($order->status === 'received', 422, 'Order already processed');

        $order->update(['status' => 'confirmed']);

        try {
            $order->customer->notify(new OrderStatusNotification($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('Confirm notification failed: ' . $e->getMessage());
        }

        FindRiderForOrder::dispatch($order->fresh());

        return back()->with('success', 'Order confirmed. Searching for rider...');
    }

    public function ready(Request $request, Order $order)
    {
        $restaurant = auth()->user()->restaurant;
        abort_unless($order->restaurant_id === $restaurant->id, 403);

        $allowedStatuses = ['confirmed', 'rider_assigned'];

        if (!in_array($order->status, $allowedStatuses)) {
            return back()->with('error', 'Order must be "confirmed" or "rider_assigned" first. Current: ' . $order->status);
        }

        $order->update([
            'status' => 'preparing',
            'restaurant_started_preparing_at' => now(),
        ]);

        try {
            $order->customer->notify(new OrderStatusNotification($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('Preparing notification failed: ' . $e->getMessage());
        }

        if ($order->rider && $order->rider->user) {
            try {
                $order->rider->user->notify(
                    new \App\Notifications\OrderReadyForRiderNotification($order->fresh())
                );
            } catch (\Throwable $e) {
                \Log::warning('Rider preparing notification failed: ' . $e->getMessage());
            }

            try {
                broadcast(new \App\Events\OrderReadyForRider($order->fresh()));
            } catch (\Throwable $e) {
                \Log::warning('OrderReadyForRider broadcast failed: ' . $e->getMessage());
            }

            try {
                broadcast(new \App\Events\OrderReadyForRiderBroadcast($order->fresh()));
            } catch (\Throwable $e) {
                \Log::error('OrderReadyForRiderBroadcast failed: ' . $e->getMessage());
            }
        } else {
            FindRiderForOrder::dispatch($order->fresh());
        }

        try {
            broadcast(new OrderStatusUpdated($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('OrderStatusUpdated broadcast failed: ' . $e->getMessage());
        }

        return back()->with('success', 'Order marked as preparing. Rider notified!');
    }

    public function markReady(Order $order)
    {
        $restaurant = auth()->user()->restaurant;
        abort_unless($order->restaurant_id === $restaurant->id, 403);

        $allowedStatuses = ['preparing', 'rider_assigned'];

        if (!in_array($order->status, $allowedStatuses)) {
            return back()->with('error', 'Order must be "preparing" first. Current: ' . $order->status);
        }

        $order->update([
            'status' => 'ready_for_pickup',
            'restaurant_marked_ready_at' => now(),
        ]);

        try {
            $order->customer->notify(new OrderStatusNotification($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('Mark ready notification failed: ' . $e->getMessage());
        }

        if ($order->rider && $order->rider->user) {
            try {
                $order->rider->user->notify(
                    new \App\Notifications\OrderReadyForRiderNotification($order->fresh())
                );
            } catch (\Throwable $e) {
                \Log::warning('Rider mark ready notification failed: ' . $e->getMessage());
            }

            try {
                broadcast(new \App\Events\OrderReadyForRider($order->fresh()));
            } catch (\Throwable $e) {
                \Log::warning('OrderReadyForRider broadcast failed: ' . $e->getMessage());
            }
        } else {
            FindRiderForOrder::dispatch($order->fresh());
        }

        try {
            broadcast(new OrderStatusUpdated($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('OrderStatusUpdated broadcast failed: ' . $e->getMessage());
        }

        return back()->with('success', 'Order ready! Rider notified.');
    }

    public function reject(Request $request, Order $order)
    {
        $restaurant = auth()->user()->restaurant;
        abort_unless($order->restaurant_id === $restaurant->id, 403);

        $data = $request->validate([
            'rejection_reason' => 'required|string|max:500',
        ]);

        $order->update([
            'status' => 'rejected',
            'rejection_reason' => trim($data['rejection_reason']),
        ]);

        try {
            $order->customer->notify(new OrderStatusNotification($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('Reject notification failed: ' . $e->getMessage());
        }

        try {
            broadcast(new OrderStatusUpdated($order->fresh()));
        } catch (\Throwable $e) {
            \Log::warning('OrderStatusUpdated broadcast failed: ' . $e->getMessage());
        }

        return back()->with('success', 'Order rejected.');
    }

    public function storeExternal(Request $request)
    {
        $restaurant = auth()->user()->restaurant;

        $data = $request->validate([
            'customer_name' => 'required|string',
            'delivery_address' => 'required|string',
            'delivery_lat' => 'required|numeric',
            'delivery_lng' => 'required|numeric',
            'food_cost' => 'required|numeric|min:0',
        ]);

        $config = SystemConfig::current();
        $deliveryFee = $config->default_delivery_fee;
        $commissionRate = $config->commission_rate;
        $commissionAmount = round($data['food_cost'] * ($commissionRate / 100), 2);
        $restaurantEarnings = $data['food_cost'] - $commissionAmount;

        $order = Order::create([
            'customer_id' => auth()->id(),
            'restaurant_id' => $restaurant->id,
            'status' => 'confirmed',
            'food_cost' => $data['food_cost'],
            'delivery_fee' => $deliveryFee,
            'commission_rate' => $commissionRate,
            'commission_amount' => $commissionAmount,
            'restaurant_earnings' => $restaurantEarnings,
            'total_amount' => $data['food_cost'] + $deliveryFee,
            'delivery_address' => $data['delivery_address'],
            'delivery_lat' => $data['delivery_lat'],
            'delivery_lng' => $data['delivery_lng'],
            'is_external_order' => true,
        ]);

        FindRiderForOrder::dispatch($order);

        return back()->with('success', 'External order added. Searching for rider...');
    }

    public function toggleOpen(Request $request)
    {
        $restaurant = auth()->user()->restaurant;
        $restaurant->update(['is_open' => !$restaurant->is_open]);

        return back()->with('success', $restaurant->is_open
            ? 'Restaurant is now OPEN.'
            : 'Restaurant is now CLOSED.');
    }

    public function profile()
    {
        $restaurant = auth()->user()->restaurant;

        return Inertia::render('Restaurant/Profile', [
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'address' => $restaurant->address,
                'latitude' => (float) ($restaurant->latitude ?? 0),
                'longitude' => (float) ($restaurant->longitude ?? 0),
                'prep_time_minutes' => (int) ($restaurant->prep_time_minutes ?? 20),
                'badge' => $restaurant->badge ?: '',
                'cuisine' => $restaurant->cuisine ?: '',
                'display_badge' => $restaurant->display_badge ?: null,
                'is_open' => (bool) $restaurant->is_open,
                'has_schedule' => $restaurant->hasSchedule(),
                'cover_image_url' => $restaurant->cover_image_url ?: null,
                'profile_image_url' => $restaurant->profile_image_url ?: null,
            ],
        ]);
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'address' => 'required|string',
            'latitude' => 'required|numeric',
            'longitude' => 'required|numeric',
            'prep_time_minutes' => 'nullable|integer|min:1|max:120',
            'badge' => 'nullable|string|max:50',
        ]);

        $restaurant = auth()->user()->restaurant;
        $restaurant->update($data);

        return back()->with('success', 'Restaurant profile updated.');
    }

    public function uploadCover(Request $request)
    {
        $request->validate([
            'cover' => 'required|image|mimes:jpeg,jpg,png,webp|max:5120',
        ]);

        $restaurant = auth()->user()->restaurant;

        if ($restaurant->cover_image) {
            $old = storage_path('app/public/' . $restaurant->cover_image);
            if (file_exists($old)) @unlink($old);
        }

        $dir = storage_path('app/public/restaurants');
        if (!file_exists($dir)) mkdir($dir, 0755, true);

        $file = $request->file('cover');
        $filename = 'restaurants/cover_' . uniqid() . '_' . time() . '.' . $file->getClientOriginalExtension();
        $file->move($dir, basename($filename));

        $restaurant->cover_image = $filename;
        $restaurant->save();

        return back()->with('success', 'Cover image updated!');
    }

    public function uploadProfileImage(Request $request)
    {
        $request->validate([
            'profile_image' => 'required|image|mimes:jpeg,jpg,png,webp|max:5120',
        ]);

        $restaurant = auth()->user()->restaurant;

        if ($restaurant->profile_image) {
            $old = storage_path('app/public/' . $restaurant->profile_image);
            if (file_exists($old)) @unlink($old);
        }

        $dir = storage_path('app/public/restaurants');
        if (!file_exists($dir)) mkdir($dir, 0755, true);

        $file = $request->file('profile_image');
        $filename = 'restaurants/profile_' . uniqid() . '_' . time() . '.' . $file->getClientOriginalExtension();
        $file->move($dir, basename($filename));

        $restaurant->profile_image = $filename;
        $restaurant->save();

        return back()->with('success', 'Profile image updated!');
    }

    public function removeCover()
    {
        $restaurant = auth()->user()->restaurant;

        if ($restaurant->cover_image) {
            $path = storage_path('app/public/' . $restaurant->cover_image);
            if (file_exists($path)) @unlink($path);
        }

        $restaurant->cover_image = null;
        $restaurant->save();

        return back()->with('success', 'Cover image removed.');
    }

    public function removeProfileImage()
    {
        $restaurant = auth()->user()->restaurant;

        if ($restaurant->profile_image) {
            $path = storage_path('app/public/' . $restaurant->profile_image);
            if (file_exists($path)) @unlink($path);
        }

        $restaurant->profile_image = null;
        $restaurant->save();

        return back()->with('success', 'Profile image removed.');
    }

    public function hours()
    {
        $restaurant = auth()->user()->restaurant;
        $existing = $restaurant->hours->keyBy('day_of_week');
        $days = [];
        $dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        for ($i = 0; $i < 7; $i++) {
            $openRaw = $existing->has($i) && $existing[$i]->open_time ? $existing[$i]->open_time : '09:00';
            $closeRaw = $existing->has($i) && $existing[$i]->close_time ? $existing[$i]->close_time : '21:00';

            $days[] = [
                'day_of_week' => $i,
                'day_name' => $dayNames[$i],
                'is_open' => $existing->has($i) ? (bool) $existing[$i]->is_open : false,
                'open_time' => substr((string) $openRaw, 0, 5),
                'close_time' => substr((string) $closeRaw, 0, 5),
            ];
        }

        return Inertia::render('Restaurant/Hours', [
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'is_open' => (bool) $restaurant->is_open,
            ],
            'days' => $days,
        ]);
    }

    public function updateHours(Request $request)
    {
        $restaurant = auth()->user()->restaurant;

        $data = $request->validate([
            'days' => 'required|array|size:7',
            'days.*.day_of_week' => 'required|integer|between:0,6',
            'days.*.is_open' => 'nullable|boolean',
            'days.*.open_time' => 'nullable|date_format:H:i',
            'days.*.close_time' => 'nullable|date_format:H:i|after:days.*.open_time',
        ]);

        foreach ($data['days'] as $day) {
            $isOpen = !empty($day['is_open']);

            \App\Models\RestaurantHour::updateOrCreate(
                [
                    'restaurant_id' => $restaurant->id,
                    'day_of_week' => $day['day_of_week'],
                ],
                [
                    'is_open' => $isOpen,
                    'open_time' => $isOpen ? ($day['open_time'] ?? '09:00') : null,
                    'close_time' => $isOpen ? ($day['close_time'] ?? '21:00') : null,
                ]
            );
        }

        \Artisan::call('restaurants:auto-toggle');

        return back()->with('success', 'Operating hours updated successfully.');
    }

    public function orders(Request $request)
    {
        $restaurant = auth()->user()->restaurant;

        $query = Order::with(['customer', 'rider.user', 'items'])
            ->where('restaurant_id', $restaurant->id);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->from);
        }

        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->to);
        }

        $paginated = $query->latest()->paginate(20)->withQueryString();

        $orders = [
            'data' => collect($paginated->items())->map(fn ($order) => [
                'id' => $order->id,
                'status' => $order->status,
                'created_at_human' => $order->created_at
                    ? Carbon::parse($order->created_at)->format('M d, Y · H:i')
                    : null,
                'items_count' => $order->items->count(),
                'items' => $order->items->map(fn ($i) => [
                    'id' => $i->id,
                    'name' => $i->name,
                    'quantity' => (int) $i->quantity,
                ])->values(),
                'total_amount' => (float) $order->total_amount,
                'is_external_order' => (bool) $order->is_external_order,
                'customer_name' => $order->customer?->name ?? null,
                'delivery_address' => $order->delivery_address,
                'rider_name' => $order->rider?->user?->name ?? null,
                'restaurant_rating' => $order->restaurant_rating ? (int) $order->restaurant_rating : null,
                'is_confirmed_received' => $order->isConfirmedReceived(),
                'has_delivery_issue' => $order->hasDeliveryIssue(),
                'customer_received_at_human' => $order->customer_received_at
                    ? Carbon::parse($order->customer_received_at)->format('M d, Y · g:i A')
                    : null,
                'delivery_issue_reason' => $order->delivery_issue_reason,
                'rejection_reason' => $order->rejection_reason,
                'cancellation_reason' => $order->cancellation_reason,
            ])->values(),
            'total' => $paginated->total(),
            'current_page' => $paginated->currentPage(),
            'last_page' => $paginated->lastPage(),
            'links' => $paginated->linkCollection()->map(fn ($l) => [
                'url' => $l['url'],
                'label' => $l['label'],
                'active' => $l['active'],
            ])->values(),
        ];

        $totalSales = (float) Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'delivered')
            ->sum('food_cost');

        $totalOrders = Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'delivered')
            ->count();

        $avgRating = \App\Models\Review::where('restaurant_id', $restaurant->id)
            ->published()
            ->avg('rating');

        $stats = [
            'total_sales' => $totalSales,
            'total_orders' => $totalOrders,
            'avg_rating' => $avgRating ? round($avgRating, 2) : 'N/A',
        ];

        return Inertia::render('Restaurant/Orders', [
            'restaurant' => [
                'name' => $restaurant->name,
                'cover_image_url' => $restaurant->cover_image_url ?: null,
                'profile_image_url' => $restaurant->profile_image_url ?: null,
            ],
            'orders' => $orders,
            'stats' => $stats,
            'filters' => [
                'status' => $request->status ?? '',
                'from' => $request->from ?? '',
                'to' => $request->to ?? '',
            ],
        ]);
    }

    public function analytics(Request $request)
    {
        $restaurant = auth()->user()->restaurant;

        $query = Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'delivered');

        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->from);
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->to);
        }

        $totalSales = (float) (clone $query)->sum('food_cost');
        $totalOrders = (clone $query)->count();
        $avgOrderValue = $totalOrders > 0 ? $totalSales / $totalOrders : 0.0;

        $avgRating = \App\Models\Review::where('restaurant_id', $restaurant->id)
            ->published()
            ->avg('rating');

        $stats = [
            'total_sales' => $totalSales,
            'total_orders' => $totalOrders,
            'avg_order_value' => $avgOrderValue,
            'avg_rating' => $avgRating ? round($avgRating, 2) : 'N/A',
        ];

        $topItems = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->where('orders.restaurant_id', $restaurant->id)
            ->where('orders.status', 'delivered')
            ->select(
                'order_items.name',
                DB::raw('SUM(order_items.quantity) as total_quantity'),
                DB::raw('SUM(order_items.price * order_items.quantity) as total_revenue')
            )
            ->groupBy('order_items.name')
            ->orderByDesc('total_quantity')
            ->limit(10)
            ->get()
            ->map(fn ($item) => [
                'name' => $item->name,
                'total_quantity' => (int) $item->total_quantity,
                'total_revenue' => (float) $item->total_revenue,
            ])
            ->values();

        $dailySalesRows = Order::where('restaurant_id', $restaurant->id)
            ->where('status', 'delivered')
            ->where('created_at', '>=', now()->subDays(7))
            ->select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('COUNT(*) as count'),
                DB::raw('SUM(food_cost) as total')
            )
            ->groupBy('date')
            ->orderByDesc('date')
            ->get();

        $dailySales = $dailySalesRows->map(function ($day) {
            $d = Carbon::parse($day->date);

            return [
                'date' => $day->date,
                'day_num' => $d->format('d'),
                'day_name' => $d->format('l'),
                'date_formatted' => $d->format('M d, Y'),
                'short_label' => $d->format('M d'),
                'count' => (int) $day->count,
                'total' => (float) $day->total,
            ];
        })->values();

        $chartSorted = $dailySales->sortBy('date')->values();

        return Inertia::render('Restaurant/Analytics', [
            'stats' => $stats,
            'topItems' => $topItems,
            'dailySales' => $dailySales,
            'chartLabels' => $chartSorted->pluck('short_label')->values(),
            'chartData' => $chartSorted->pluck('total')->values(),
            'filters' => [
                'from' => $request->from ?? '',
                'to' => $request->to ?? '',
            ],
        ]);
    }
}
