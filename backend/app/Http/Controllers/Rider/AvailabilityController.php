<?php

namespace App\Http\Controllers\Rider;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class AvailabilityController extends Controller
{
    public function dashboard()
    {
        $rider = auth()->user()->rider;

        $activeStatuses = [
            'rider_assigned',
            'preparing',
            'ready_for_pickup',
            'picked_up',
            'out_for_delivery',
        ];

        $currentOrder = Order::with(['restaurant', 'customer', 'items', 'payment'])
            ->where('rider_id', $rider->id)
            ->whereIn('status', $activeStatuses)
            ->latest()
            ->first();

        $readyOrders = collect();
        if (!$currentOrder) {
            $config = \App\Models\SystemConfig::current();
            $radiusKm = $config->service_radius_km;

            if ($rider->latitude && $rider->longitude) {
                $service = new \App\Services\RiderSearchService();
                $readyOrders = Order::with(['restaurant', 'customer', 'items'])
                    ->where('status', 'ready_for_pickup')
                    ->whereNull('rider_id')
                    ->latest()
                    ->limit(20)
                    ->get()
                    ->filter(function ($order) use ($rider, $radiusKm, $service) {
                        if (!$order->restaurant) {
                            return false;
                        }
                        $distance = $service->distanceKm(
                            (float) $order->restaurant->latitude,
                            (float) $order->restaurant->longitude,
                            (float) $rider->latitude,
                            (float) $rider->longitude
                        );

                        return $distance <= $radiusKm;
                    })
                    ->map(fn ($order) => [
                        'id' => $order->id,
                        'restaurant_name' => $order->restaurant?->name ?? 'Restaurant',
                        'restaurant_address' => $order->restaurant?->address ?? '',
                        'delivery_address' => $order->delivery_address,
                        'food_cost' => (float) $order->food_cost,
                        'delivery_fee' => (float) $order->delivery_fee,
                        'items_count' => $order->items->count(),
                    ])
                    ->values();
            }
        }

        $completedToday = Order::where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->whereDate('updated_at', today())
            ->count();

        $earningsToday = (float) Order::where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->whereDate('updated_at', today())
            ->sum('delivery_fee');

        return Inertia::render('Rider/Dashboard', [
            'rider' => [
                'id' => $rider->id,
                'is_online' => (bool) $rider->is_online,
                'is_available' => (bool) $rider->is_available,
                'latitude' => $rider->latitude ? (float) $rider->latitude : null,
                'longitude' => $rider->longitude ? (float) $rider->longitude : null,
            ],
            'currentOrder' => $currentOrder ? [
                'id' => $currentOrder->id,
                'status' => $currentOrder->status,
                'rider_state' => $currentOrder->rider_state,
                'rider_state_label' => $currentOrder->rider_state_label,
                'is_prepaid' => $currentOrder->isPrepaid(),
                'payment_method_label' => $currentOrder->payment_method_label,
                'payment_reference' => $currentOrder->payment_reference,
                'verified_pickup_at' => $currentOrder->verified_pickup_at
                    ? Carbon::parse($currentOrder->verified_pickup_at)->format('M d, Y · g:i A')
                    : null,
                'food_cost' => (float) $currentOrder->food_cost,
                'delivery_fee' => (float) $currentOrder->delivery_fee,
                'total_amount' => (float) $currentOrder->total_amount,
                'commission_amount' => (float) ($currentOrder->commission_amount ?? 0),
                'commission_rate' => (float) ($currentOrder->commission_rate ?? 0),
                'restaurant_earnings' => (float) ($currentOrder->restaurant_earnings ?? $currentOrder->food_cost),
                'delivery_address' => $currentOrder->delivery_address,
                'delivery_lat' => (float) $currentOrder->delivery_lat,
                'delivery_lng' => (float) $currentOrder->delivery_lng,
                'has_payment' => (bool) $currentOrder->payment,
                'restaurant' => [
                    'id' => $currentOrder->restaurant?->id,
                    'name' => $currentOrder->restaurant?->name ?? '—',
                    'address' => $currentOrder->restaurant?->address ?? '',
                    'latitude' => (float) ($currentOrder->restaurant?->latitude ?? 0),
                    'longitude' => (float) ($currentOrder->restaurant?->longitude ?? 0),
                    'profile_image_url' => $currentOrder->restaurant?->profile_image_url ?: null,
                ],
                'customer' => [
                    'id' => $currentOrder->customer?->id,
                    'name' => $currentOrder->customer?->name ?? 'Customer',
                    'gender' => $currentOrder->customer?->gender,
                ],
            ] : null,
            'readyOrders' => $readyOrders,
            'completedToday' => $completedToday,
            'earningsToday' => $earningsToday,
        ]);
    }

    public function chatInbox(Request $request)
    {
        $rider = auth()->user()->rider;
        $userId = auth()->id();
        $showHidden = $request->boolean('show_hidden');

        if (!$rider) {
            return Inertia::render('Rider/ChatInbox', [
                'conversations' => [],
                'showHidden' => $showHidden,
            ]);
        }

        $query = Order::with(['restaurant', 'customer', 'items'])
            ->where('rider_id', $rider->id)
            ->where(function ($q) {
                $q->whereHas('messages')
                    ->orWhere(function ($sub) {
                        $sub->whereIn('status', [
                            'rider_assigned',
                            'preparing',
                            'ready_for_pickup',
                            'picked_up',
                            'out_for_delivery',
                        ]);
                    });
            });

        if (!$showHidden) {
            $query->where(function ($q) {
                $q->whereNull('hidden_for_rider_at')
                    ->orWhereHas('messages', function ($sub) {
                        $sub->whereColumn('messages.created_at', '>', 'orders.hidden_for_rider_at');
                    });
            });
        }

        $orders = $query
            ->orderByRaw("
                CASE
                    WHEN status IN ('rider_assigned', 'picked_up', 'out_for_delivery') THEN 0
                    ELSE 1
                END
            ")
            ->orderByDesc('updated_at')
            ->get();

        $conversations = $orders->map(function ($order) use ($userId) {
            $lastMessage = $order->messages()->latest()->first();
            $unreadCount = $order->messages()
                ->where('sender_id', '!=', $userId)
                ->whereNull('read_at')
                ->count();
            $customer = $order->customer;

            return [
                'order_id' => $order->id,
                'order_status' => $order->status,
                'restaurant_name' => $order->restaurant?->name ?? 'Restaurant',
                'customer_name' => $customer?->name ?? 'Customer',
                'customer_avatar_url' => $customer?->avatar_url ?: null,
                'customer_avatar_color' => $customer?->avatar_color ?? 'bg-gray-400',
                'customer_initials' => $customer?->initials ?? '?',
                'last_message_body' => $lastMessage ? Str::limit($lastMessage->body, 50) : null,
                'last_message_time' => $lastMessage?->created_at
                    ? Carbon::parse($lastMessage->created_at)->diffForHumans(null, true)
                    : null,
                'last_message_is_mine' => $lastMessage ? $lastMessage->sender_id === $userId : false,
                'unread_count' => $unreadCount,
                'is_active' => in_array($order->status, ['rider_assigned', 'picked_up', 'out_for_delivery']),
                'is_hidden' => !is_null($order->hidden_for_rider_at),
            ];
        })->values();

        return Inertia::render('Rider/ChatInbox', compact('conversations', 'showHidden'));
    }

    public function unreadActive()
    {
        $rider = auth()->user()->rider;

        if (!$rider) {
            return response()->json(['unread' => 0]);
        }

        $activeOrder = Order::where('rider_id', $rider->id)
            ->whereIn('status', ['rider_assigned', 'picked_up', 'out_for_delivery'])
            ->first();

        if (!$activeOrder) {
            return response()->json(['unread' => 0]);
        }

        $unread = $activeOrder->messages()
            ->where('sender_id', '!=', auth()->id())
            ->whereNull('read_at')
            ->count();

        return response()->json(['unread' => $unread]);
    }

    public function clearChats()
    {
        $rider = auth()->user()->rider;

        if (!$rider) {
            return back()->with('error', 'Rider not found.');
        }

        $updatedCount = Order::where('rider_id', $rider->id)
            ->whereHas('messages')
            ->update(['hidden_for_rider_at' => now()]);

        return back()->with('success', "Hidden {$updatedCount} chat conversations. Messages are still kept for records.");
    }

    public function history()
    {
        $rider = auth()->user()->rider;

        $paginated = Order::with(['restaurant', 'customer', 'items'])
            ->where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->latest()
            ->paginate(20);

        $orders = [
            'data' => collect($paginated->items())->map(fn ($order) => [
                'id' => $order->id,
                'restaurant_name' => $order->restaurant?->name ?? 'Restaurant',
                'delivery_fee' => (float) $order->delivery_fee,
                'delivery_address' => $order->delivery_address,
                'rider_rating' => $order->rider_rating ? (int) $order->rider_rating : null,
                'is_confirmed_received' => $order->isConfirmedReceived(),
                'has_delivery_issue' => $order->hasDeliveryIssue(),
                'delivery_issue_reason' => $order->delivery_issue_reason,
                'updated_at_human' => $order->updated_at
                    ? Carbon::parse($order->updated_at)->format('M d, Y · H:i')
                    : null,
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

        $totalEarnings = (float) Order::where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->sum('delivery_fee');

        $totalDeliveries = Order::where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->count();

        $avgRating = Order::where('rider_id', $rider->id)
            ->whereNotNull('rider_rating')
            ->avg('rider_rating');

        $stats = [
            'total_earnings' => $totalEarnings,
            'total_deliveries' => $totalDeliveries,
            'avg_rating' => $avgRating ? round($avgRating, 2) : 'N/A',
        ];

        return Inertia::render('Rider/History', compact('orders', 'stats'));
    }

    public function earnings(Request $request)
    {
        $rider = auth()->user()->rider;

        $period = $request->query('period', '7days');

        $from = match ($period) {
            '30days' => now()->subDays(30)->startOfDay(),
            'month' => now()->startOfMonth(),
            default => now()->subDays(7)->startOfDay(),
        };

        $to = now();

        $query = Order::where('rider_id', $rider->id)
            ->where('status', 'delivered')
            ->whereBetween('updated_at', [$from, $to]);

        $totalEarnings = (float) (clone $query)->sum('delivery_fee');
        $totalDeliveries = (clone $query)->count();
        $avgPerDelivery = $totalDeliveries > 0 ? $totalEarnings / $totalDeliveries : 0.0;

        $dailyEarnings = (clone $query)
            ->selectRaw('DATE(updated_at) as date')
            ->selectRaw('COUNT(*) as count')
            ->selectRaw('SUM(delivery_fee) as total')
            ->groupBy('date')
            ->orderBy('date', 'desc')
            ->get();

        $bestDayRow = $dailyEarnings->sortByDesc('total')->first();
        $bestDay = $bestDayRow ? [
            'date_formatted' => Carbon::parse($bestDayRow->date)->format('F d, Y'),
            'count' => (int) $bestDayRow->count,
            'total' => (float) $bestDayRow->total,
        ] : null;

        $allDays = [];
        $current = $from->copy()->startOfDay();
        $endOfDay = $to->copy()->endOfDay();

        while ($current <= $endOfDay) {
            $dateStr = $current->format('Y-m-d');
            $existing = $dailyEarnings->firstWhere('date', $dateStr);

            $allDays[] = [
                'date' => $dateStr,
                'label' => $current->format('M d'),
                'count' => (int) ($existing->count ?? 0),
                'total' => (float) ($existing->total ?? 0),
            ];

            $current->addDay();
        }

        $chartLabels = collect($allDays)->pluck('label')->values();
        $chartData = collect($allDays)->pluck('total')->values();

        return Inertia::render('Rider/Earnings', [
            'period' => $period,
            'fromLabel' => $from->format('M d'),
            'toLabel' => $to->format('M d, Y'),
            'totalEarnings' => $totalEarnings,
            'totalDeliveries' => $totalDeliveries,
            'avgPerDelivery' => $avgPerDelivery,
            'bestDay' => $bestDay,
            'chartLabels' => $chartLabels,
            'chartData' => $chartData,
            'allDays' => $allDays,
        ]);
    }

    public function profile()
    {
        return redirect()->route('profile.index');
    }

    public function updateProfile(Request $request)
    {
        $user = auth()->user();
        $rider = $user->rider;

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:20',
            'vehicle_type' => 'nullable|string|max:50',
            'vehicle_plate' => 'nullable|string|max:20',
        ]);

        $user->update([
            'name' => $data['name'],
            'phone' => $data['phone'] ?? null,
        ]);

        $rider->update([
            'vehicle_type' => $data['vehicle_type'] ?? null,
            'vehicle_plate' => $data['vehicle_plate'] ?? null,
        ]);

        return back()->with('success', 'Profile updated.');
    }

    public function toggleOnline(Request $request)
    {
        $rider = auth()->user()->rider;

        if ($rider->is_online) {
            $hasActiveOrder = Order::where('rider_id', $rider->id)
                ->whereIn('status', ['rider_assigned', 'picked_up', 'out_for_delivery'])
                ->exists();

            if ($hasActiveOrder) {
                return response()->json([
                    'ok' => false,
                    'is_online' => true,
                    'is_available' => $rider->is_available,
                    'message' => 'Cannot go offline — you have an active delivery. Complete it first.',
                ], 422);
            }
        }

        $rider->update([
            'is_online' => !$rider->is_online,
            'is_available' => !$rider->is_online,
        ]);

        return response()->json([
            'ok' => true,
            'is_online' => $rider->is_online,
            'is_available' => $rider->is_available,
        ]);
    }

    public function updateLocation(Request $request)
    {
        $data = $request->validate([
            'latitude' => 'required|numeric',
            'longitude' => 'required|numeric',
        ]);

        $rider = auth()->user()->rider;

        $rider->update([
            'latitude' => $data['latitude'],
            'longitude' => $data['longitude'],
            'last_location_at' => now(),
        ]);

        $activeOrder = Order::where('rider_id', $rider->id)
            ->whereIn('status', ['rider_assigned', 'picked_up', 'out_for_delivery'])
            ->first();

        if ($activeOrder) {
            broadcast(new \App\Events\RiderLocationUpdated(
                orderId: $activeOrder->id,
                latitude: (float) $data['latitude'],
                longitude: (float) $data['longitude'],
                riderName: auth()->user()->name,
            ));
        }

        return response()->json(['ok' => true]);
    }

    public function chat($order = null)
    {
        $rider = auth()->user()->rider;

        $activeStatuses = [
            'rider_assigned',
            'preparing',
            'ready_for_pickup',
            'picked_up',
            'out_for_delivery',
        ];

        $currentOrder = null;
        if ($order) {
            $currentOrder = Order::with(['restaurant', 'customer', 'items', 'payment'])
                ->where('id', $order)
                ->where('rider_id', $rider->id)
                ->first();
        }

        if (!$currentOrder) {
            $currentOrder = Order::with(['restaurant', 'customer', 'items', 'payment'])
                ->where('rider_id', $rider->id)
                ->whereIn('status', $activeStatuses)
                ->latest()
                ->first();
        }

        if (!$currentOrder) {
            $currentOrder = Order::with(['restaurant', 'customer', 'items', 'payment'])
                ->where('rider_id', $rider->id)
                ->where('status', 'delivered')
                ->whereHas('messages')
                ->latest()
                ->first();
        }

        if (!$currentOrder) {
            return redirect()->route('rider.chat')->with('error', 'Chat not found.');
        }

        $customer = $currentOrder->customer;

        return Inertia::render('Rider/Chat', [
            'currentOrder' => [
                'id' => $currentOrder->id,
                'status' => $currentOrder->status,
                'delivery_address' => $currentOrder->delivery_address,
                'restaurant_name' => $currentOrder->restaurant?->name ?? 'Restaurant',
                'customer_name' => $customer?->name ?? 'Customer',
                'customer_avatar_url' => $customer?->avatar_url ?: null,
                'customer_avatar_color' => $customer?->avatar_color ?? 'bg-white/20',
                'customer_initials' => $customer?->initials ?? '?',
            ],
        ]);
    }
}
