import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import Pagination from '../../Components/Pagination';
import { BackPillLink } from '../../Components/NavArrow';

const SECTIONS = [
    { key: 'delivered', label: 'Completed Orders', subtitle: 'Successfully delivered to customers' },
    { key: 'cancelled', label: 'Cancelled Orders', subtitle: 'Cancelled by customer' },
    { key: 'rejected', label: 'Rejected Orders', subtitle: 'Rejected by your restaurant' },
    { key: 'no_rider', label: 'No Rider Available', subtitle: 'Orders where no rider accepted' },
];

export default function Orders({
    restaurant = {},
    orders = { data: [], links: [], total: 0 },
    stats = {},
    filters = {},
}) {
    const [status, setStatus] = useState(filters.status || '');
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');
    const [collapsed, setCollapsed] = useState({});

    const items = orders.data || [];

    const applyFilter = (e) => {
        e.preventDefault();
        const params = {};
        if (status) params.status = status;
        if (from) params.from = from;
        if (to) params.to = to;
        router.get('/restaurant/orders', params, { preserveScroll: true });
    };

    const toggleSection = (key) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

    return (
        <AppLayout title="Order History">
            <div className="max-w-4xl mx-auto space-y-5">
                {/* HERO HEADER */}
                <div className="relative overflow-hidden bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] shadow-xl">
                    <div className="relative h-32 overflow-hidden">
                        {restaurant.cover_image_url ? (
                            <img
                                src={restaurant.cover_image_url}
                                alt={restaurant.name}
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 via-orange-600 to-neutral-900" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                        <div className="absolute top-4 left-4 z-10">
                            <BackPillLink href="/restaurant/dashboard" label="" onLight />
                        </div>
                        <div className="absolute top-4 right-4 bg-gradient-to-r from-orange-500 to-orange-600 rounded-full px-3.5 py-1.5 shadow-lg">
                            <span className="text-xs font-bold uppercase text-white">{orders.total} Orders</span>
                        </div>
                    </div>

                    <div className="relative z-10 px-6 -mt-10">
                        <div className="flex items-end gap-4 mb-5">
                            <div className="w-20 h-20 rounded-2xl bg-white dark:bg-[#141414] border-4 border-white dark:border-[#141414] shadow-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {restaurant.profile_image_url ? (
                                    <img
                                        src={restaurant.profile_image_url}
                                        alt={restaurant.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <svg className="w-8 h-8 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                )}
                            </div>
                            <div className="flex-1 pb-1 min-w-0">
                                <p className="text-xs text-neutral-500 uppercase font-medium">Restaurant</p>
                                <h1 className="text-2xl font-bold text-neutral-900 dark:text-white truncate">
                                    Order History
                                </h1>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 pb-6 border-t border-neutral-100 dark:border-[#262626] pt-5">
                            <div>
                                <p className="text-[10px] text-neutral-500 uppercase font-medium">Total Sales</p>
                                <p className="text-xl font-bold text-orange-500 mt-1">
                                    ₱{Number(stats.total_sales || 0).toFixed(0)}
                                </p>
                            </div>
                            <div className="border-l border-neutral-100 dark:border-[#262626] pl-3">
                                <p className="text-[10px] text-neutral-500 uppercase font-medium">Delivered</p>
                                <p className="text-xl font-bold text-neutral-900 dark:text-white mt-1">
                                    {stats.total_orders ?? 0}
                                </p>
                            </div>
                            <div className="border-l border-neutral-100 dark:border-[#262626] pl-3">
                                <p className="text-[10px] text-neutral-500 uppercase font-medium">Rating</p>
                                <p className="text-xl font-bold text-neutral-900 dark:text-white mt-1">
                                    {stats.avg_rating !== 'N/A' ? `${stats.avg_rating} ★` : 'N/A'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* FILTERS */}
                <form
                    onSubmit={applyFilter}
                    className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-5"
                >
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white mb-4">Filters</p>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                                Status
                            </label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                            >
                                <option value="">All Status</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="rejected">Rejected</option>
                                <option value="no_rider">No Rider</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                                From
                            </label>
                            <input
                                type="date"
                                value={from}
                                onChange={(e) => setFrom(e.target.value)}
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white dark:[color-scheme:dark] rounded-xl px-3 py-2.5 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                                To
                            </label>
                            <input
                                type="date"
                                value={to}
                                onChange={(e) => setTo(e.target.value)}
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white dark:[color-scheme:dark] rounded-xl px-3 py-2.5 text-sm"
                            />
                        </div>
                        <div className="flex items-end gap-2">
                            <button
                                type="submit"
                                className="flex-1 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-md"
                            >
                                Apply
                            </button>
                            <Link
                                href="/restaurant/orders"
                                className="px-4 py-2.5 text-sm font-semibold text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-[#262626] rounded-xl"
                            >
                                Reset
                            </Link>
                        </div>
                    </div>
                </form>

                {/* ORDER SECTIONS */}
                {items.length === 0 ? (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-12 text-center">
                        <h3 className="font-semibold text-neutral-900 dark:text-white mb-1">No orders found</h3>
                        <p className="text-sm text-neutral-500">Try adjusting your filters</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {SECTIONS.map((sec) => {
                            const secOrders = items.filter((o) => o.status === sec.key);
                            if (secOrders.length === 0) return null;
                            const isOpen = !collapsed[sec.key];

                            return (
                                <div key={sec.key} className="space-y-3">
                                    <button
                                        type="button"
                                        onClick={() => toggleSection(sec.key)}
                                        className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-[#262626] hover:border-orange-300 transition"
                                    >
                                        <div className="text-left">
                                            <div className="flex items-center gap-2">
                                                <h3 className="font-bold text-neutral-900 dark:text-white text-sm">
                                                    {sec.label}
                                                </h3>
                                                <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                                                    {secOrders.length}
                                                </span>
                                            </div>
                                            <p className="text-xs text-neutral-500">{sec.subtitle}</p>
                                        </div>
                                        <span className="text-neutral-400">{isOpen ? '▲' : '▼'}</span>
                                    </button>

                                    {isOpen && (
                                        <div className="space-y-3">
                                            {secOrders.map((order) => (
                                                <div
                                                    key={order.id}
                                                    className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden"
                                                >
                                                    <div className="px-5 py-3 bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-between">
                                                        <div>
                                                            <p className="font-bold text-sm">Order #{order.id}</p>
                                                            <p className="text-xs opacity-80 uppercase">
                                                                {order.status.replace(/_/g, ' ')}
                                                            </p>
                                                        </div>
                                                        <p className="text-xs opacity-75">{order.created_at_human}</p>
                                                    </div>

                                                    <div className="p-5 flex items-start justify-between gap-4">
                                                        <div className="flex-1 min-w-0 space-y-1.5">
                                                            <div className="flex items-center gap-4 mb-2">
                                                                <div>
                                                                    <p className="text-xs text-neutral-500">Items</p>
                                                                    <p className="text-sm font-bold text-neutral-900 dark:text-white">
                                                                        {order.items_count}{' '}
                                                                        {order.items_count === 1 ? 'item' : 'items'}
                                                                    </p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-xs text-neutral-500">Total</p>
                                                                    <p className="text-sm font-bold text-orange-500">
                                                                        ₱{Number(order.total_amount).toFixed(2)}
                                                                    </p>
                                                                </div>
                                                                {order.is_external_order && (
                                                                    <span className="text-[10px] bg-neutral-900 text-white px-2 py-1 rounded-full font-semibold uppercase">
                                                                        External
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {order.customer_name && (
                                                                <p className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                                                                    <svg className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                                    </svg>
                                                                    <span>{order.customer_name}</span>
                                                                </p>
                                                            )}
                                                            <p className="flex items-start gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                                                                <svg className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                </svg>
                                                                <span>{order.delivery_address}</span>
                                                            </p>
                                                            {order.rider_name && (
                                                                <p className="flex items-center gap-1.5 text-xs text-orange-600 font-medium">
                                                                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1" />
                                                                    </svg>
                                                                    <span>Rider: {order.rider_name}</span>
                                                                </p>
                                                            )}
                                                            {order.restaurant_rating && (
                                                                <p className="text-xs text-orange-500 font-semibold">
                                                                    {'★'.repeat(order.restaurant_rating)}
                                                                </p>
                                                            )}
                                                            {order.rejection_reason && order.status === 'rejected' && (
                                                                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                                                                    Rejection reason: {order.rejection_reason}
                                                                </p>
                                                            )}
                                                            {order.cancellation_reason && order.status === 'cancelled' && (
                                                                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                                                    Cancelled reason: {order.cancellation_reason}
                                                                </p>
                                                            )}
                                                            {order.has_delivery_issue ? (
                                                                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400">
                                                                    Customer reported not received{order.delivery_issue_reason ? `: ${order.delivery_issue_reason}` : ''}
                                                                </p>
                                                            ) : order.is_confirmed_received ? (
                                                                <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                                                    ✓ Customer confirmed received
                                                                </p>
                                                            ) : order.status === 'delivered' && (
                                                                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                                                    Pending customer receipt confirmation
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="hidden sm:block bg-neutral-50 dark:bg-[#0a0a0a] rounded-xl p-3 min-w-[140px] border border-neutral-100 dark:border-[#262626]">
                                                            <p className="text-[10px] text-neutral-500 uppercase font-medium mb-1">
                                                                Items
                                                            </p>
                                                            {(order.items || []).slice(0, 3).map((it) => (
                                                                <p
                                                                    key={it.id}
                                                                    className="text-xs text-neutral-700 dark:text-neutral-300"
                                                                >
                                                                    <strong>{it.quantity}×</strong> {it.name}
                                                                </p>
                                                            ))}
                                                            {(order.items || []).length > 3 && (
                                                                <p className="text-[10px] text-neutral-400 italic">
                                                                    + {order.items.length - 3} more
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                <Pagination links={orders.links} />
            </div>
        </AppLayout>
    );
}
