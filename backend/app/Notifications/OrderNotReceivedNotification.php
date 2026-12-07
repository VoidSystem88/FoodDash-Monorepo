<?php

namespace App\Notifications;

use App\Events\NotificationSent;
use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class OrderNotReceivedNotification extends Notification
{
    use Queueable;

    public function __construct(public Order $order) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $url = match ($notifiable->role ?? 'admin') {
            'rider' => route('rider.history'),
            'restaurant' => route('restaurant.orders'),
            'admin' => route('admin.orders.show', $this->order),
            default => route('customer.orders.show', $this->order),
        };

        $title = "Order #{$this->order->id} Not Received";
        $customerName = $this->order->customer?->name ?? 'Customer';
        $reason = \Illuminate\Support\Str::limit((string) ($this->order->delivery_issue_reason ?? ''), 80);
        $body = "{$customerName} reported Order #{$this->order->id} did not arrive" . ($reason ? ": {$reason}" : '.');

        if ($notifiable->id) {
            broadcast(new NotificationSent(
                userId: $notifiable->id,
                id: (string) \Illuminate\Support\Str::uuid(),
                title: $title,
                body: $body,
                url: $url,
                icon: 'warning-triangle',
                createdAt: now()->toIso8601String(),
            ));
        }

        return [
            'title' => $title,
            'body' => $body,
            'url' => $url,
            'icon' => 'warning-triangle',
            'order_id' => $this->order->id,
        ];
    }
}
