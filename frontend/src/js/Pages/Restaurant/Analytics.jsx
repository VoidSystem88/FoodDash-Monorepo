import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import LineChart from '../../Components/LineChart';
import { BackPillLink } from '../../Components/NavArrow';

export default function Analytics({
    stats = {},
    topItems = [],
    dailySales = [],
    chartLabels = [],
    chartData = [],
    filters = {},
}) {
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');

    const applyFilter = (e) => {
        e.preventDefault();
        const params = {};
        if (from) params.from = from;
        if (to) params.to = to;
        router.get('/restaurant/analytics', params, { preserveScroll: true });
    };

    return (
        <AppLayout title="Sales Analytics">
            <div className="max-w-5xl mx-auto space-y-5">
                {/* HERO HEADER */}
                <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 rounded-2xl shadow-xl text-white p-6">
                    <div className="flex justify-between items-start mb-5">
                        <div className="flex items-center gap-3">
                            <BackPillLink href="/restaurant/dashboard" label="" onLight />
                            <div>
                                <p className="text-xs text-white/70 uppercase font-medium">Restaurant</p>
                                <h1 className="text-xl font-bold leading-tight">Sales Analytics</h1>
                            </div>
                        </div>
                        {(filters.from || filters.to) && (
                            <span className="bg-white/15 rounded-full px-3.5 py-1.5 text-xs font-bold border border-white/20">
                                {filters.from || 'Start'} → {filters.to || 'Now'}
                            </span>
                        )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-5 border-t border-white/20">
                        <div>
                            <p className="text-[10px] text-white/70 uppercase font-medium">Total Sales</p>
                            <p className="text-xl font-bold mt-1">₱{Number(stats.total_sales || 0).toFixed(0)}</p>
                        </div>
                        <div className="md:border-l md:border-white/20 md:pl-3">
                            <p className="text-[10px] text-white/70 uppercase font-medium">Orders</p>
                            <p className="text-xl font-bold mt-1">{stats.total_orders ?? 0}</p>
                        </div>
                        <div className="md:border-l md:border-white/20 md:pl-3">
                            <p className="text-[10px] text-white/70 uppercase font-medium">Avg Order</p>
                            <p className="text-xl font-bold mt-1">₱{Number(stats.avg_order_value || 0).toFixed(0)}</p>
                        </div>
                        <div className="md:border-l md:border-white/20 md:pl-3">
                            <p className="text-[10px] text-white/70 uppercase font-medium">Rating</p>
                            <p className="text-xl font-bold mt-1">
                                {stats.avg_rating !== 'N/A' ? `${stats.avg_rating} ★` : 'N/A'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* FILTERS */}
                <form
                    onSubmit={applyFilter}
                    className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-5"
                >
                    <p className="text-sm font-bold text-neutral-900 dark:text-white mb-4">Date Range</p>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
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
                        <div className="flex items-end gap-2 md:col-span-2">
                            <button
                                type="submit"
                                className="flex-1 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-md"
                            >
                                Apply Filter
                            </button>
                            <Link
                                href="/restaurant/analytics"
                                className="px-4 py-2.5 text-sm font-semibold text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-[#262626] rounded-xl"
                            >
                                Reset
                            </Link>
                        </div>
                    </div>
                </form>

                {/* SALES CHART */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-6">
                    <div className="mb-5">
                        <h2 className="font-bold text-neutral-900 dark:text-white">Sales Trend</h2>
                        <p className="text-xs text-neutral-500">Last 7 days</p>
                    </div>
                    {dailySales.length > 0 ? (
                        <LineChart labels={chartLabels} data={chartData} label="Sales (₱)" />
                    ) : (
                        <div className="py-12 text-center">
                            <p className="text-sm text-neutral-500 font-medium">No sales data yet</p>
                            <p className="text-xs text-neutral-400 mt-1">
                                Complete orders to see your sales trend
                            </p>
                        </div>
                    )}
                </div>

                {/* TOP SELLING ITEMS */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden">
                    <div className="px-6 py-4 border-b border-neutral-100 dark:border-[#262626]">
                        <h2 className="font-bold text-neutral-900 dark:text-white">Top Selling Items</h2>
                        <p className="text-xs text-neutral-500">Most popular menu items</p>
                    </div>
                    {topItems.length > 0 ? (
                        <div className="divide-y divide-neutral-100 dark:divide-[#262626]">
                            {topItems.map((item, idx) => (
                                <div
                                    key={item.name}
                                    className="px-6 py-4 flex items-center gap-4 hover:bg-neutral-50 dark:hover:bg-[#0a0a0a] transition"
                                >
                                    <div
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                                            idx === 0
                                                ? 'bg-orange-500 text-white'
                                                : idx <= 2
                                                  ? 'bg-neutral-800 text-white'
                                                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-300'
                                        }`}
                                    >
                                        {idx + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-neutral-900 dark:text-white truncate">
                                            {item.name}
                                        </p>
                                        <p className="text-xs text-neutral-500">
                                            {item.total_quantity} {item.total_quantity === 1 ? 'order' : 'orders'}
                                        </p>
                                    </div>
                                    <p className="font-bold text-orange-500">
                                        ₱{Number(item.total_revenue).toFixed(0)}
                                    </p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-12 text-center text-sm text-neutral-500">No items sold yet</div>
                    )}
                </div>

                {/* DAILY SALES BREAKDOWN */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden">
                    <div className="px-6 py-4 border-b border-neutral-100 dark:border-[#262626]">
                        <h2 className="font-bold text-neutral-900 dark:text-white">Daily Breakdown</h2>
                        <p className="text-xs text-neutral-500">Sales per day</p>
                    </div>
                    {dailySales.length > 0 ? (
                        <div className="divide-y divide-neutral-100 dark:divide-[#262626]">
                            {dailySales.map((day) => (
                                <div
                                    key={day.date}
                                    className="px-6 py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-[#0a0a0a] transition"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-white flex items-center justify-center font-bold text-xs">
                                            {day.day_num}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-neutral-900 dark:text-white text-sm">
                                                {day.day_name}
                                            </p>
                                            <p className="text-xs text-neutral-500">{day.date_formatted}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-orange-500">
                                            ₱{Number(day.total).toFixed(0)}
                                        </p>
                                        <p className="text-xs text-neutral-500">
                                            {day.count} {day.count === 1 ? 'order' : 'orders'}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-12 text-center text-sm text-neutral-500">No daily data yet</div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
