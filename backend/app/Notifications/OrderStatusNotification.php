<?php

namespace App\Notifications;

use App\Events\NotificationSent;
use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrderStatusNotification extends Notification
{
    use Queueable;

    public function __construct(public Order $order) {}

    public function via(object $notifiable): array
    {
        return ['mail', 'database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $labels = [
            'confirmed' => 'Order Confirmed',
            'preparing' => 'Preparing Your Food',
            'finding_rider' => 'Finding a Rider',
            'rider_assigned' => 'Rider Assigned',
            'picked_up' => 'Order Picked Up',
            'out_for_delivery' => 'Out for Delivery',
            'delivered' => 'Order Delivered',
            'cancelled' => 'Order Cancelled',
            'rejected' => 'Order Rejected',
            'no_rider' => 'No Rider Available',
        ];

        $label = $labels[$this->order->status]
            ?? ucfirst(str_replace('_', ' ', $this->order->status));

        $mail = (new MailMessage)
            ->subject("Order #{$this->order->id} — {$label}")
            ->greeting("Hi {$notifiable->name}!")
            ->line("Your order from **{$this->order->restaurant->name}** is now: **{$label}**");

        if ($this->order->status === 'rejected' && $this->order->rejection_reason) {
            $mail->line("Reason: {$this->order->rejection_reason}");
        }

        if ($this->order->status === 'cancelled' && $this->order->cancellation_reason) {
            $mail->line("Reason: {$this->order->cancellation_reason}");
        }

        if ($this->order->status === 'rider_assigned' && $this->order->rider) {
            $mail->line("Rider: **{$this->order->rider->user->name}**");
        }

        if (!in_array($this->order->status, ['cancelled', 'rejected', 'no_rider'])) {
            $mail->action('Track Order', url("/orders/{$this->order->id}"));
        }

        if ($this->order->status === 'delivered') {
            $mail->line('Please open your order to tap Order Received, or report if your order did not arrive.');
        }

        if ($this->order->status === 'cancelled') {
            $mail->line('We hope to serve you again soon.');
        }

        return $mail;
    }

    public function toArray(object $notifiable): array
    {
        $labels = [
            'confirmed' => 'Order Confirmed',
            'preparing' => 'Preparing Your Food',
            'finding_rider' => 'Finding a Rider',
            'rider_assigned' => 'Rider Assigned',
            'picked_up' => 'Order Picked Up',
            'out_for_delivery' => 'Out for Delivery',
            'delivered' => 'Order Delivered',
            'cancelled' => 'Order Cancelled',
            'rejected' => 'Order Rejected',
            'no_rider' => 'No Rider Available',
        ];

        // ⭐ Icon identifiers (hindi emoji) — i-map sa SVG sa frontend
        $iconKeys = [
            'confirmed' => 'check-circle',
            'preparing' => 'book-open',
            'finding_rider' => 'magnifying-glass',
            'rider_assigned' => 'truck',
            'picked_up' => 'package',
            'out_for_delivery' => 'lightning-bolt',
            'delivered' => 'check-circle',
            'cancelled' => 'x-circle',
            'rejected' => 'warning-triangle',
            'no_rider' => 'ban',
        ];

        $label = $labels[$this->order->status] ?? 'Order Update';
        $iconKey = $iconKeys[$this->order->status] ?? 'bell';

        $body = "Order #{$this->order->id} — {$label}";
        if ($this->order->status === 'delivered') {
            $body = "Order #{$this->order->id} — Marked delivered. Tap Order Received or report if missing.";
        } elseif ($this->order->status === 'rejected') {
            $body = $this->order->rejection_reason
                ? "Order #{$this->order->id} rejected: {$this->order->rejection_reason}"
                : "Order #{$this->order->id} was rejected by the restaurant.";
        } elseif ($this->order->status === 'cancelled' && $this->order->cancellation_reason) {
            $body = "Order #{$this->order->id} cancelled: {$this->order->cancellation_reason}";
        } elseif ($this->order->status === 'rider_assigned' && $this->order->rider) {
            $body .= " ({$this->order->rider->user->name})";
        }

        // Broadcast in real-time
        if ($notifiable->id) {
            broadcast(new NotificationSent(
                userId: $notifiable->id,
                id: (string) \Illuminate\Support\Str::uuid(),
                title: $label,
                body: $body,
                url: route('customer.orders.show', $this->order),
                icon: $iconKey,        // ⭐ identifier (hindi emoji)
                createdAt: now()->toIso8601String(),
            ));
        }

        return [
            'title' => $label,
            'body' => $body,
            'url' => route('customer.orders.show', $this->order),
            'icon' => $iconKey,        // ⭐ identifier
            'order_id' => $this->order->id,
        ];
    }
}