import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import NotificationIcon from '../../Components/NotificationIcon';

export default function Index({ notifications = [] }) {
    const hasUnread = notifications.some((n) => !n.read);

    const handleNotificationClick = (n) => {
        // Kung may custom URL galing sa notification
        if (n.url) {
            // Mark as read muna (pero huwag hintayin ang redirect from backend)
            router.post(`/notifications/${n.id}/read`, {}, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    // Manual na redirect para ma-preserve ang #hash
                    router.visit(n.url);
                },
                onError: () => {
                    router.visit(n.url);
                }
            });
        } else {
            // Fallback
            router.visit(`/notifications/${n.id}/read`);
        }
    };

    return (
        <AppLayout title="Notifications">
            <div className="max-w-3xl mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900 dark:text-neutral-100">Notifications</h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1">
                            All your order updates and messages
                        </p>
                    </div>

                    {hasUnread && (
                        <button
                            type="button"
                            onClick={() => router.post('/notifications/mark-all-read')}
                            className="text-sm text-orange-600 dark:text-orange-400 hover:underline font-medium"
                        >
                            Mark all as read
                        </button>
                    )}
                </div>

                {notifications.length === 0 ? (
                    <div className="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 p-16 text-center">
                        <div className="mx-auto w-12 h-12 rounded-full bg-gray-100 dark:bg-dark-850 flex items-center justify-center mb-3 text-gray-400">
                            <NotificationIcon icon="bell" size="md" />
                        </div>
                        <p className="text-gray-500 dark:text-neutral-400">No notifications yet.</p>
                        <p className="text-sm text-gray-400 dark:text-neutral-500 mt-2">
                            We&apos;ll notify you when something happens!
                        </p>
                    </div>
                ) : (
                    <div className="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 divide-y divide-gray-100 dark:divide-gray-800">
                        {notifications.map((n) => (
                            <div
                                key={n.id}
                                onClick={() => handleNotificationClick(n)}
                                className={`cursor-pointer flex gap-4 p-4 hover:bg-gray-50 dark:hover:bg-dark-850 transition ${
                                    n.read ? '' : 'bg-orange-50 dark:bg-orange-950/30'
                                }`}
                            >
                                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-950/40 flex items-center justify-center">
                                    <NotificationIcon icon={n.icon} size="md" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start gap-2">
                                        <p className="font-medium text-gray-900 dark:text-neutral-100">{n.title}</p>
                                        {!n.read && (
                                            <span className="flex-shrink-0 w-2 h-2 rounded-full bg-orange-500 mt-1.5" />
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-neutral-400 mt-0.5">{n.body}</p>
                                    <p className="text-xs text-gray-400 dark:text-neutral-500 mt-1">{n.created_at}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}