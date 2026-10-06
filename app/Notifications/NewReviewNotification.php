<?php

namespace App\Notifications;

use App\Events\NotificationSent;
use App\Models\Review;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class NewReviewNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Review $review) {}

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $stars = str_repeat('⭐', $this->review->rating);

        // ✅ ESCAPE all user-controlled data
        $customerName = e($this->review->user->name);
        $reviewTitle = e($this->review->title);
        $reviewBody = e(\Illuminate\Support\Str::limit($this->review->body, 200));
        $restaurantName = e($this->review->restaurant->name);

        $mail = (new MailMessage)
            ->subject("New Review for {$restaurantName}")
            ->greeting("Hi " . e($notifiable->name) . "!")
            ->line("You received a new review from **{$customerName}**.")
            ->line('')
            ->line("Rating: {$stars} ({$this->review->rating}/5)");

        if ($this->review->title) {
            $mail->line("Title: **{$reviewTitle}**");
        }

        $mail->line('')
            ->line('Review:')
            ->line('"' . $reviewBody . '"')
            ->line('')
            ->action('View & Reply', route('restaurant.reviews.index'))
            ->line('You can reply to this review to show your appreciation or address concerns.')
            ->salutation('— The FoodDash Team');

        return $mail;
    }

    public function toArray(object $notifiable): array
    {
        $stars = str_repeat('⭐', $this->review->rating);

        // ✅ ESCAPE all user-controlled data
        $customerName = e($this->review->user->name);
        $reviewBody = e(\Illuminate\Support\Str::limit($this->review->body, 60));

        $title = "New review from {$customerName}";
        $body = "{$stars} — {$reviewBody}";

        // Broadcast real-time
        if ($notifiable->id) {
            broadcast(new NotificationSent(
                userId: $notifiable->id,
                id: (string) \Illuminate\Support\Str::uuid(),
                title: $title,
                body: $body,
                url: route('restaurant.reviews.index'),
                icon: 'star',
                createdAt: now()->toIso8601String(),
            ));
        }

        return [
            'title' => $title,
            'body' => $body,
            'url' => route('restaurant.reviews.index'),
            'icon' => 'star',
            'review_id' => $this->review->id,
            'restaurant_id' => $this->review->restaurant_id,
        ];
    }
}