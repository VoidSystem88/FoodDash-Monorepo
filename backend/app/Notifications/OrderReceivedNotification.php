<?php

namespace App\Notifications;

use App\Events\NotificationSent;
use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class OrderReceivedNotification extends Notification
{
    use Queueable;

    public function __construct(public Order $order) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $url = match ($notifiable->role ?? 'customer') {
            'rider' => route('rider.history'),
            'restaurant' => route('restaurant.orders'),
            'admin' => route('admin.orders.show', $this->order),
            default => route('customer.orders.show', $this->order),
        };

        $title = "Order #{$this->order->id} Received";
        $customerName = $this->order->customer?->name ?? 'Customer';
        $body = "{$customerName} confirmed receipt of Order #{$this->order->id}.";

        if ($notifiable->id) {
            broadcast(new NotificationSent(
                userId: $notifiable->id,
                id: (string) \Illuminate\Support\Str::uuid(),
                title: $title,
                body: $body,
                url: $url,
                icon: 'check-circle',
                createdAt: now()->toIso8601String(),
            ));
        }

        return [
            'title' => $title,
            'body' => $body,
            'url' => $url,
            'icon' => 'check-circle',
            'order_id' => $this->order->id,
        ];
    }
}
