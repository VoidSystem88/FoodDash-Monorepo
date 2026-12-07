<?php

namespace App\Http\Controllers\Rider;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    public function messages($order)
    {
        $currentOrder = Order::where('id', $order)
            ->whereHas('rider', fn($q) => $q->where('user_id', auth()->id()))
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

    public function send(Request $request, $order)
    {
        $currentOrder = Order::where('id', $order)
            ->whereHas('rider', fn($q) => $q->where('user_id', auth()->id()))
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

    public function typing(Request $request, $order)
    {
        $currentOrder = Order::where('id', $order)
            ->whereHas('rider', fn($q) => $q->where('user_id', auth()->id()))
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

    public function markRead($order)
    {
        $currentOrder = Order::where('id', $order)
            ->whereHas('rider', fn($q) => $q->where('user_id', auth()->id()))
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
