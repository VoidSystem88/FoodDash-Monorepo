import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function ChatInbox({ conversations = [], showHidden = false }) {
    const [showConfirm, setShowConfirm] = useState(false);

    const clearAll = () => {
        router.delete('/rider/chat/clear-all', {
            onSuccess: () => setShowConfirm(false),
        });
    };

    return (
        <AppLayout title="Rider Chats">
            <div className="max-w-3xl mx-auto">
                <div className="mb-6 flex justify-between items-start gap-3 flex-wrap">
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900 dark:text-neutral-100">Chats</h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1">
                            {conversations.length} {conversations.length === 1 ? 'conversation' : 'conversations'}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href={showHidden ? '/rider/chat' : '/rider/chat?show_hidden=1'}
                            className="text-xs px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-700 text-gray-600 dark:text-neutral-300 hover:border-orange-400 transition"
                        >
                            {showHidden ? 'Hide cleared' : 'Show cleared'}
                        </Link>
                        {conversations.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowConfirm(true)}
                                className="inline-flex items-center gap-2 text-sm text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-2 rounded-lg font-medium transition"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {conversations.length === 0 ? (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-12 text-center">
                        <h3 className="font-bold text-gray-900 dark:text-neutral-100 mb-1">No chats yet</h3>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mb-4">
                            You can chat with customers when you have an active delivery.
                        </p>
                        <Link
                            href="/rider/dashboard"
                            className="inline-flex items-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-md"
                        >
                            Back to Dashboard
                        </Link>
                    </div>
                ) : (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden divide-y divide-gray-100 dark:divide-gray-800">
                        {conversations.map((c) => (
                            <Link
                                key={c.order_id}
                                href={`/rider/chat/${c.order_id}`}
                                className={`flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50 dark:hover:bg-dark-850 transition group ${
                                    c.is_hidden ? 'opacity-60' : ''
                                }`}
                            >
                                <div className="relative flex-shrink-0">
                                    {c.customer_avatar_url ? (
                                        <img
                                            src={c.customer_avatar_url}
                                            alt={c.customer_name}
                                            className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-dark-800 shadow-sm"
                                        />
                                    ) : (
                                        <div
                                            className={`w-12 h-12 rounded-full ${c.customer_avatar_color} flex items-center justify-center text-white text-base font-bold border-2 border-white dark:border-dark-800 shadow-sm`}
                                        >
                                            {c.customer_initials}
                                        </div>
                                    )}
                                    {c.unread_count > 0 && (
                                        <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5 border-2 border-white dark:border-dark-800">
                                            {c.unread_count > 99 ? '99+' : c.unread_count}
                                        </span>
                                    )}
                                    {c.is_active && (
                                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white dark:border-dark-800 rounded-full" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2 mb-0.5">
                                        <p className="font-bold text-gray-900 dark:text-neutral-100 truncate">
                                            {c.customer_name}
                                        </p>
                                        {c.last_message_time && (
                                            <span className="text-[10px] text-gray-400 flex-shrink-0">
                                                {c.last_message_time}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                                        Order #{c.order_id} · {c.restaurant_name}
                                    </p>
                                    {c.last_message_body ? (
                                        <p className="text-sm text-gray-600 dark:text-neutral-400 truncate mt-0.5">
                                            {c.last_message_is_mine && <span className="text-gray-400">You: </span>}
                                            {c.last_message_body}
                                        </p>
                                    ) : (
                                        c.is_active && (
                                            <p className="text-sm text-orange-600 dark:text-orange-400 italic truncate mt-0.5">
                                                Tap to start chatting...
                                            </p>
                                        )
                                    )}
                                </div>

                                <div className="flex-shrink-0 flex flex-col items-end gap-1">
                                    {c.is_hidden ? (
                                        <span className="text-[10px] bg-gray-200 dark:bg-dark-700 text-gray-600 px-2 py-0.5 rounded-full font-bold uppercase">
                                            Cleared
                                        </span>
                                    ) : c.is_active ? (
                                        <span className="text-[10px] bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full font-bold uppercase">
                                            Active
                                        </span>
                                    ) : (
                                        <span className="text-[10px] bg-gray-100 dark:bg-dark-850 text-gray-600 px-2 py-0.5 rounded-full font-bold uppercase">
                                            {c.order_status}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        ))}
                    </div>
                )}

                {showConfirm && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => setShowConfirm(false)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl shadow-xl max-w-sm w-full p-6 text-center"
                        >
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-neutral-100">
                                Clear chat inbox?
                            </h3>
                            <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1 mb-6">
                                This will hide all chats from your inbox. Messages are still kept in the system for
                                records.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowConfirm(false)}
                                    className="flex-1 border border-gray-300 dark:border-dark-600 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-red-700"
                                >
                                    Clear Inbox
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
