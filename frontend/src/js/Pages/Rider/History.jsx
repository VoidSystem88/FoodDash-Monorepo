import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import Pagination from '../../Components/Pagination';
import { BackPillLink } from '../../Components/NavArrow';

export default function History({ orders = { data: [], links: [], total: 0 }, stats = {} }) {
    const items = orders.data || [];

    return (
        <AppLayout title="Delivery History">
            <div className="max-w-3xl mx-auto">
                {/* HERO HEADER */}
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 mb-6 text-white shadow-lg">
                    <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs text-white/80">Rider</p>
                                <h1 className="text-xl font-bold">Delivery History</h1>
                            </div>
                        </div>

                        <BackPillLink href="/rider/dashboard" label="Back" onLight />
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/20">
                        <div>
                            <p className="text-xs text-white/80">Total Deliveries</p>
                            <p className="text-2xl font-bold">{stats.total_deliveries ?? 0}</p>
                        </div>
                        <div>
                            <p className="text-xs text-white/80">Total Earnings</p>
                            <p className="text-2xl font-bold">₱{Number(stats.total_earnings || 0).toFixed(0)}</p>
                        </div>
                    </div>
                </div>

                {/* STAT CARDS */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4">
                        <p className="text-xs text-gray-500 dark:text-neutral-400">Earnings</p>
                        <p className="text-lg font-bold text-green-600 dark:text-green-400 mt-1">
                            ₱{Number(stats.total_earnings || 0).toFixed(0)}
                        </p>
                    </div>
                    <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4">
                        <p className="text-xs text-gray-500 dark:text-neutral-400">Deliveries</p>
                        <p className="text-lg font-bold text-gray-900 dark:text-neutral-100 mt-1">
                            {stats.total_deliveries ?? 0}
                        </p>
                    </div>
                    <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4">
                        <p className="text-xs text-gray-500 dark:text-neutral-400">Rating</p>
                        <p className="text-lg font-bold text-amber-500 mt-1">
                            {stats.avg_rating !== 'N/A' ? `★ ${stats.avg_rating}` : 'N/A'}
                        </p>
                    </div>
                </div>

                {/* LIST */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between">
                        <h2 className="font-semibold text-gray-900 dark:text-neutral-100">Recent Deliveries</h2>
                        {orders.total > 0 && (
                            <span className="text-xs text-gray-500 dark:text-neutral-400">{orders.total} total</span>
                        )}
                    </div>

                    {items.length === 0 ? (
                        <div className="p-12 text-center">
                            <h3 className="font-semibold text-gray-900 dark:text-neutral-100 mb-1">
                                No deliveries yet
                            </h3>
                            <p className="text-sm text-gray-500 dark:text-neutral-400">
                                Your completed deliveries will appear here
                            </p>
                            <Link
                                href="/rider/dashboard"
                                className="inline-block mt-4 bg-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-orange-700 transition"
                            >
                                Go to Dashboard
                            </Link>
                        </div>
                    ) : (
                        items.map((order) => (
                            <div
                                key={order.id}
                                className="p-4 border-b border-gray-100 dark:border-dark-700 last:border-0 hover:bg-gray-50 dark:hover:bg-dark-850 transition"
                            >
                                <div className="flex justify-between items-start gap-3">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-gray-900 dark:text-neutral-100 text-sm">
                                            Order #{order.id}
                                        </p>
                                        <p className="text-sm text-gray-600 dark:text-neutral-400 mt-0.5">
                                            {order.restaurant_name}
                                        </p>
                                        <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-neutral-400 mt-1 line-clamp-1">
                                            <svg className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            <span className="truncate">{order.delivery_address}</span>
                                        </p>
                                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400 flex-wrap">
                                            <span>{order.updated_at_human}</span>
                                            {order.rider_rating && (
                                                <span className="text-amber-500 font-semibold">
                                                    {'★'.repeat(order.rider_rating)}
                                                </span>
                                            )}
                                            {order.has_delivery_issue ? (
                                                <span className="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-semibold">
                                                    Reported Not Received
                                                </span>
                                            ) : order.is_confirmed_received ? (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                                                    Customer Confirmed
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold">
                                                    Pending Confirmation
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                        <p className="text-base font-bold text-green-600 dark:text-green-400">
                                            ₱{Number(order.delivery_fee).toFixed(2)}
                                        </p>
                                        <p className="text-[10px] text-gray-400 uppercase tracking-wide">earned</p>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <Pagination links={orders.links} />
            </div>
        </AppLayout>
    );
}
