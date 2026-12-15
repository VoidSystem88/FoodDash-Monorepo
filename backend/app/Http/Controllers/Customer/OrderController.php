<?php

namespace App\Http\Controllers\Customer;

use App\Events\NewOrderPlaced;
use App\Events\OrderStatusUpdated;
use App\Http\Controllers\Controller;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\SystemConfig;
use App\Models\User;
use App\Notifications\NewOrderForRestaurantNotification;
use App\Notifications\OrderNotReceivedNotification;
use App\Notifications\OrderPlacedNotification;
use App\Notifications\OrderReceivedNotification;
use App\Notifications\OrderStatusNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class OrderController extends Controller
{
    public function index()
    {
        $orders = Order::with(['restaurant', 'rider', 'items', 'review'])
            ->where('customer_id', auth()->id())
            ->latest()
            ->get()
            ->map(fn ($o) => [
                'id' => $o->id,
                'status' => $o->status,
                'restaurant_id' => $o->restaurant_id,
                'restaurant_name' => $o->restaurant?->name ?? 'Restaurant',
                'total_amount' => (float) $o->total_amount,
                'payment_method' => $o->payment_method,
                'rejection_reason' => $o->rejection_reason,
                'cancellation_reason' => $o->cancellation_reason,
                'created_at_human' => $o->created_at?->diffForHumans(),
                'can_cancel' => $o->canBeCancelledByCustomer(),
                'can_chat' => $o->canChat(),
                'can_review' => $o->canBeReviewed(),
                'can_confirm_received' => $o->canBeConfirmedReceivedByCustomer(),
                'can_report_not_received' => $o->canReportNotReceived(),
                'is_confirmed_received' => $o->isConfirmedReceived(),
                'has_delivery_issue' => $o->hasDeliveryIssue(),
                'customer_received_at_human' => $o->customer_received_at?->format('M d, Y · g:i A'),
                'delivery_issue_reported_at_human' => $o->delivery_issue_reported_at?->format('M d, Y · g:i A'),
                'delivery_issue_reason' => $o->delivery_issue_reason,
                'items' => $o->items->map(fn ($i) => [
                    'id' => $i->id,
                    'name' => $i->name,
                    'quantity' => (int) $i->quantity,
                    'price' => (float) $i->price,
                ])->values(),
            ])->values();

        return Inertia::render('Customer/Orders', compact('orders'));
    }

    public function show(Order $order)
    {
        abort_unless($order->customer_id === auth()->id(), 403);
        $order->load(['restaurant', 'rider.user', 'items', 'payment']);

        return Inertia::render('Customer/Track', [
            'order' => [
                'id' => $order->id,
                'status' => $order->status,
                'restaurant_id' => $order->restaurant_id,
                'restaurant_name' => $order->restaurant?->name ?? 'Restaurant',
                'restaurant_image_url' => $order->restaurant?->profile_image_url,
                'restaurant_lat' => (float) ($order->restaurant?->latitude ?? 8.4822),
                'restaurant_lng' => (float) ($order->restaurant?->longitude ?? 124.6472),
                'delivery_address' => $order->delivery_address,
                'delivery_lat' => (float) $order->delivery_lat,
                'delivery_lng' => (float) $order->delivery_lng,
                'payment_method' => $order->payment_method,
                'payment_reference' => $order->payment_reference,
                'rejection_reason' => $order->rejection_reason,
                'cancellation_reason' => $order->cancellation_reason,
                'has_rider' => (bool) $order->rider,
                'rider_name' => $order->rider?->user?->name,
                'rider_lat' => $order->rider?->latitude ? (float) $order->rider->latitude : null,
                'rider_lng' => $order->rider?->longitude ? (float) $order->rider->longitude : null,
                'rider_location_at_human' => $order->rider?->last_location_at?->diffForHumans(),
                'food_cost' => (float) $order->food_cost,
                'delivery_fee' => (float) $order->delivery_fee,
                'total_amount' => (float) $order->total_amount,
                'can_cancel' => $order->canBeCancelledByCustomer(),
                'can_chat' => $order->canChat(),
                'can_review' => $order->canBeReviewed(),
                'can_confirm_received' => $order->canBeConfirmedReceivedByCustomer(),
                'can_report_not_received' => $order->canReportNotReceived(),
                'is_confirmed_received' => $order->isConfirmedReceived(),
                'has_delivery_issue' => $order->hasDeliveryIssue(),
                'rider_delivered_at_human' => $order->rider_delivered_at?->format('M d, Y · g:i A'),
                'customer_received_at_human' => $order->customer_received_at?->format('M d, Y · g:i A'),
                'delivery_issue_reported_at_human' => $order->delivery_issue_reported_at?->format('M d, Y · g:i A'),
                'delivery_issue_reason' => $order->delivery_issue_reason,
                'items' => $order->items->map(fn ($i) => [
                    'id' => $i->id,
                    'name' => $i->name,
                    'quantity' => (int) $i->quantity,
                    'price' => (float) $i->price,
                ])->values(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
        'restaurant_id' => 'required|exists:restaurants,id',
        'items' => 'required|array|min:1',
        'items.*.menu_item_id' => 'required|exists:menu_items,id',
        'items.*.quantity' => 'required|integer|min:1',
        'delivery_address' => 'required|string',
        'delivery_lat' => 'required|numeric',
        'delivery_lng' => 'required|numeric',

        // ⭐ Payment
        'payment_method' => 'required|in:cod,gcash,maya',
        'payment_reference' => 'nullable|string|max:50|required_if:payment_method,gcash,maya',
    ]);

        // ============================================
        // CHECK KUNG BUKAS ANG RESTAURANT
        // ============================================
        $restaurant = Restaurant::findOrFail($data['restaurant_id']);

        if (!$restaurant->isOpenNow()) {
            return back()->with('error',
                'This restaurant is currently closed. ' . $restaurant->status_label
            );
        }

        $menuItems = MenuItem::whereIn('id', collect($data['items'])->pluck('menu_item_id'))
            ->where('restaurant_id', $data['restaurant_id'])
            ->get()
            ->keyBy('id');

        abort_if($menuItems->count() !== count($data['items']), 422, 'Invalid menu items');

        $foodCost = 0;
        foreach ($data['items'] as $item) {
            $foodCost += $menuItems[$item['menu_item_id']]->price * $item['quantity'];
        }

        // ============================================
        // COMMISSION COMPUTATION
        // ============================================
        $config = SystemConfig::current();
        $deliveryFee = $config->default_delivery_fee;
        $commissionRate = $config->commission_rate;
        $commissionAmount = round($foodCost * ($commissionRate / 100), 2);
        $restaurantEarnings = $foodCost - $commissionAmount;

        $order = DB::transaction(function () use ($data, $foodCost, $deliveryFee, $commissionRate, $commissionAmount, $restaurantEarnings, $menuItems) {
            $order = Order::create([
                'customer_id' => auth()->id(),
                'restaurant_id' => $data['restaurant_id'],
                'status' => 'received',
                'payment_method' => $data['payment_method'],
                'payment_reference' => $data['payment_reference'] ?? null,
                'payment_status' => $data['payment_method'] === 'cod' ? 'pending' : 'pending',
                'food_cost' => $foodCost,
                'delivery_fee' => $deliveryFee,
                'commission_rate' => $commissionRate,
                'commission_amount' => $commissionAmount,
                'restaurant_earnings' => $restaurantEarnings,
                'total_amount' => $foodCost + $deliveryFee,
                'delivery_address' => $data['delivery_address'],
                'delivery_lat' => $data['delivery_lat'],
                'delivery_lng' => $data['delivery_lng'],
            ]);

            foreach ($data['items'] as $item) {
                $m = $menuItems[$item['menu_item_id']];
                $order->items()->create([
                    'menu_item_id' => $m->id,
                    'name' => $m->name,
                    'price' => $m->price,
                    'quantity' => $item['quantity'],
                ]);
            }

            return $order;
        });

        // Send notifications (safeguard against mail transport failures)
        try {
            $order->customer->notify(new OrderPlacedNotification($order));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Customer order notification failed', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
            ]);
        }

        if ($order->restaurant && $order->restaurant->user) {
            try {
                $order->restaurant->user->notify(new NewOrderForRestaurantNotification($order));
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Restaurant order notification failed', [
                    'order_id' => $order->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // ⭐ BROADCAST NEW ORDER TO RESTAURANT (REAL-TIME)
        broadcast(new NewOrderPlaced($order->load('items', 'customer')));

        return redirect()->route('customer.orders.show', $order)
            ->with('success', 'Order placed successfully!');
    }

    public function rate(Request $request, Order $order)
    {
        abort_unless($order->customer_id === auth()->id(), 403);
        abort_unless($order->status === 'delivered', 422, 'Order not yet delivered');

        $data = $request->validate([
            'restaurant_rating' => 'required|integer|min:1|max:5',
            'rider_rating' => 'required|integer|min:1|max:5',
        ]);

        $order->update($data);

        return back()->with('success', 'Ratings submitted. Thank you!');
    }

    public function reorder(Order $order)
    {
        abort_unless($order->customer_id === auth()->id(), 403);

        $items = $order->items->map(fn($item) => [
            'menu_item_id' => $item->menu_item_id,
            'quantity' => $item->quantity,
        ])->toArray();

        session()->flash('reorder_items', $items);

        return redirect()->route('customer.restaurants.show', $order->restaurant);
    }

    /**
     * Cancel an order (customer side).
     */
/**
 * Cancel an order (customer side).
 */
public function cancel(Request $request, Order $order)
{
    abort_unless($order->customer_id === auth()->id(), 403);

    if (!$order->canBeCancelledByCustomer()) {
        return back()->with('error',
            'Cannot cancel this order. It is already ' .
            str_replace('_', ' ', $order->status) . '.'
        );
    }

    $data = $request->validate([
        'cancellation_reason' => 'required|string|max:500',
    ]);

    // Save rider reference bago i-cancel
    $rider = $order->rider;

    $order->update([
        'status' => 'cancelled',
        'cancellation_reason' => $data['cancellation_reason'],
        'cancelled_at' => now(),
    ]);

    $order->refresh();

    // Notify restaurant
    if ($order->restaurant && $order->restaurant->user) {
        $order->restaurant->user->notify(new OrderStatusNotification($order));
    }

    // ⭐ Notify rider at i-free siya
    if ($rider && $rider->user) {
        $rider->user->notify(
            new \App\Notifications\OrderCancelledForRiderNotification($order)
        );

        broadcast(new \App\Events\OrderCancelledForRider($order));

        // Free the rider
        $rider->update(['is_available' => true]);
    }

    broadcast(new OrderStatusUpdated($order));

    return redirect()
        ->route('customer.orders.show', $order)
        ->with('success', 'Order cancelled successfully.');
}

    /**
     * Customer confirms that the order has been received.
     */
    public function confirmReceived(Request $request, Order $order)
    {
        abort_unless($order->customer_id === auth()->id(), 403);

        if (!$order->canBeConfirmedReceivedByCustomer()) {
            return back()->with('error', 'Order receipt cannot be confirmed right now.');
        }

        $wasOutForDelivery = $order->status === 'out_for_delivery';

        $order->update([
            'status' => 'delivered',
            'customer_received_at' => now(),
        ]);

        $order->refresh();
        $order->load(['customer', 'restaurant.user', 'rider.user']);

        if ($wasOutForDelivery && $order->rider) {
            $order->rider->update(['is_available' => true]);
        }

        $recipients = collect([
            $order->restaurant?->user,
            $order->rider?->user,
        ])->filter();

        foreach ($recipients as $recipient) {
            try {
                $recipient->notify(new OrderReceivedNotification($order));
            } catch (\Throwable $e) {
                \Log::warning('OrderReceivedNotification failed', [
                    'order_id' => $order->id,
                    'user_id' => $recipient->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        try {
            broadcast(new OrderStatusUpdated($order));
        } catch (\Throwable $e) {
            \Log::warning('OrderStatusUpdated broadcast failed', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('success', 'Order confirmed as received! Thank you.');
    }

    /**
     * Customer reports that the order did not arrive.
     */
    public function reportNotReceived(Request $request, Order $order)
    {
        abort_unless($order->customer_id === auth()->id(), 403);

        if (!$order->canReportNotReceived()) {
            return back()->with('error', 'Cannot report non-delivery for this order.');
        }

        $data = $request->validate([
            'reason' => 'required|string|min:5|max:500',
        ]);

        $order->update([
            'delivery_issue_reported_at' => now(),
            'delivery_issue_reason' => trim($data['reason']),
        ]);

        $order->refresh();
        $order->load(['customer', 'restaurant.user', 'rider.user']);

        $admins = User::where('role', 'admin')->get();
        $recipients = collect([
            $order->restaurant?->user,
            $order->rider?->user,
        ])
            ->merge($admins)
            ->filter()
            ->unique('id');

        foreach ($recipients as $recipient) {
            try {
                $recipient->notify(new OrderNotReceivedNotification($order));
            } catch (\Throwable $e) {
                \Log::warning('OrderNotReceivedNotification failed', [
                    'order_id' => $order->id,
                    'user_id' => $recipient->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        try {
            broadcast(new OrderStatusUpdated($order));
        } catch (\Throwable $e) {
            \Log::warning('OrderStatusUpdated broadcast failed', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('success', 'Report submitted. The restaurant, rider, and support team have been notified.');
    }
}