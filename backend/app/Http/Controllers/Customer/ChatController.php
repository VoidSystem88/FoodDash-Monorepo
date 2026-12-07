<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class ChatController extends Controller
{
    /**
     * Chat inbox — listahan ng lahat ng orders na may messages.
     */
    public function inbox(Request $request)
    {
        $userId = auth()->id();
        $showHidden = $request->boolean('show_hidden');

        $query = Order::with(['restaurant', 'rider.user', 'items'])
        ->where('customer_id', $userId)
        ->where(function ($q) {
            // May existing messages
            $q->whereHas('messages')
            // O active order (para lumabas agad ang chat kahit walang messages)
            ->orWhere(function ($sub) {
                $sub->whereNotNull('rider_id')
                    ->whereIn('status', ['rider_assigned', 'picked_up', 'out_for_delivery']);
            });
        });

        // Filter: kung hindi show_hidden, hindi ipakita ang hidden (o may bagong message)
        if (!$showHidden) {
            $query->where(function ($q) {
                $q->whereNull('hidden_for_customer_at')
                  ->orWhereHas('messages', function ($sub) {
                      $sub->whereColumn('messages.created_at', '>', 'orders.hidden_for_customer_at');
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
            $riderUser = $order->rider?->user;

            return [
                'order_id' => $order->id,
                'restaurant_name' => $order->restaurant?->name ?? 'Restaurant',
                'rider_name' => $riderUser?->name ?? 'Rider',
                'rider_avatar_url' => $riderUser?->avatar_url ?: null,
                'rider_avatar_color' => $riderUser?->avatar_color ?? 'bg-gray-400',
                'rider_initials' => $riderUser?->initials ?? '?',
                'last_message_body' => $lastMessage ? Str::limit($lastMessage->body, 50) : null,
                'last_message_time' => $lastMessage?->created_at?->diffForHumans(null, true),
                'last_message_is_mine' => $lastMessage ? $lastMessage->sender_id === $userId : false,
                'unread_count' => $unreadCount,
                'is_active' => in_array($order->status, [
                    'rider_assigned', 'picked_up', 'out_for_delivery'
                ]),
                'is_hidden' => !is_null($order->hidden_for_customer_at),
            ];
        })->values();

        return Inertia::render('Customer/ChatInbox', compact('conversations', 'showHidden'));
    }

    /**
     * Specific chat page.
     */
    public function show($order)
    {
        $currentOrder = Order::with(['restaurant', 'rider.user', 'items', 'payment'])
            ->where('id', $order)
            ->where('customer_id', auth()->id())
            ->first();

        if (!$currentOrder) {
            return redirect()->route('customer.chat')
                ->with('error', 'Chat not found.');
        }

        $riderUser = $currentOrder->rider?->user;

        return Inertia::render('Customer/Chat', [
            'currentOrder' => [
                'id' => $currentOrder->id,
                'status' => $currentOrder->status,
                'restaurant_name' => $currentOrder->restaurant?->name ?? '',
                'rider_name' => $riderUser?->name ?? 'Rider',
                'rider_avatar_url' => $riderUser?->avatar_url ?: null,
                'rider_avatar_color' => $riderUser?->avatar_color ?? 'bg-white/20',
                'rider_initials' => $riderUser?->initials ?? '?',
            ],
        ]);
    }

    /**
     * Unread count for active order.
     */
    public function unreadActive()
    {
        $activeOrder = Order::where('customer_id', auth()->id())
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

    /**
     * Clear all chats (soft hide).
     */
    public function clearChats()
    {
        $updatedCount = Order::where('customer_id', auth()->id())
            ->whereHas('messages')
            ->update(['hidden_for_customer_at' => now()]);

        return back()->with('success', "Hidden {$updatedCount} chat conversations. Messages are still kept for records.");
    }
        /**
     * Get all messages for an order (JSON).
     */
    public function messages($order)
    {
        $currentOrder = Order::where('id', $order)
            ->where('customer_id', auth()->id())
            ->firstOrFail();

        $messages = $currentOrder->messages()
            ->latest()
            ->limit(100)
            ->get()
            ->reverse()
            ->values()
            ->map(fn ($m) => [
                'id' => $m->id,
                'order_id' => $m->order_id,
                'sender_id' => $m->sender_id,
                'sender_name' => $m->sender?->name ?? 'Unknown',
                'sender_role' => $m->sender?->role,
                'sender_avatar_url' => $m->sender?->avatar_url,
                'sender_initials' => $m->sender?->initials ?? '?',
                'sender_avatar_color' => $m->sender?->avatar_color ?? 'bg-gray-500',
                'body' => $m->body,
                'created_at' => $m->created_at?->toIso8601String(),
                'created_at_human' => $m->created_at?->diffForHumans() ?? 'now',
                'delivered_at' => $m->delivered_at?->toIso8601String(),
                'read_at' => $m->read_at?->toIso8601String(),
            ]);

        return response()->json(['messages' => $messages]);
    }

    /**
     * Send a message.
     */
    public function send(Request $request, $order)
    {
        $currentOrder = Order::where('id', $order)
            ->where('customer_id', auth()->id())
            ->firstOrFail();

        $data = $request->validate([
            'body' => 'required|string|max:1000',
        ]);

        $message = $currentOrder->messages()->create([
            'sender_id' => auth()->id(),
            'body' => $data['body'],
            'delivered_at' => now(),
        ]);

        $message->load('sender');

        broadcast(new \App\Events\MessageSent($message))->toOthers();

        return response()->json([
            'message' => [
                'id' => $message->id,
                'order_id' => $message->order_id,
                'sender_id' => $message->sender_id,
                'sender_name' => $message->sender?->name ?? 'Unknown',
                'sender_role' => $message->sender?->role,
                'sender_avatar_url' => $message->sender?->avatar_url,
                'sender_initials' => $message->sender?->initials ?? '?',
                'sender_avatar_color' => $message->sender?->avatar_color ?? 'bg-gray-500',
                'body' => $message->body,
                'created_at' => $message->created_at?->toIso8601String(),
                'created_at_human' => $message->created_at?->diffForHumans() ?? 'now',
                'delivered_at' => $message->delivered_at?->toIso8601String(),
                'read_at' => $message->read_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Broadcast typing indicator.
     */
    public function typing(Request $request, $order)
    {
        $currentOrder = Order::where('id', $order)
            ->where('customer_id', auth()->id())
            ->firstOrFail();

        $isTyping = $request->boolean('is_typing');

        broadcast(new \App\Events\UserTyping(
            orderId: $currentOrder->id,
            userId: auth()->id(),
            userName: auth()->user()->name,
            isTyping: $isTyping,
        ))->toOthers();

        return response()->json(['ok' => true]);
    }

    /**
     * Mark messages as read.
     */
    public function markRead($order)
    {
        $currentOrder = Order::where('id', $order)
            ->where('customer_id', auth()->id())
            ->firstOrFail();

        $unreadIds = $currentOrder->messages()
            ->where('sender_id', '!=', auth()->id())
            ->whereNull('read_at')
            ->pluck('id')
            ->toArray();

        if (empty($unreadIds)) {
            return response()->json(['ok' => true, 'count' => 0]);
        }

        $currentOrder->messages()
            ->whereIn('id', $unreadIds)
            ->update(['read_at' => now(), 'delivered_at' => now()]);

        broadcast(new \App\Events\MessagesRead(
            orderId: $currentOrder->id,
            readerId: auth()->id(),
            messageIds: $unreadIds,
        ))->toOthers();

        return response()->json(['ok' => true, 'count' => count($unreadIds)]);
    }
}