import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import LineChart from '../../Components/LineChart';
import { BackPillLink } from '../../Components/NavArrow';

export default function Earnings({
    period = '7days',
    fromLabel = '',
    toLabel = '',
    totalEarnings = 0,
    totalDeliveries = 0,
    avgPerDelivery = 0,
    bestDay = null,
    chartLabels = [],
    chartData = [],
    allDays = [],
}) {
    const hasChartData = chartData.some((v) => Number(v) > 0);
    const activeDays = [...allDays].reverse().filter((d) => d.count > 0);

    const periodBtn = (key, label) => (
        <Link
            key={key}
            href={`/rider/earnings?period=${key}`}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                period === key
                    ? 'bg-orange-500 text-white'
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
        >
            {label}
        </Link>
    );

    return (
        <AppLayout title="Rider Earnings">
            <div className="max-w-4xl mx-auto">
                <div className="mb-6 flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900 dark:text-neutral-100">Earnings</h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1">
                            Track your delivery income
                        </p>
                    </div>
                    <BackPillLink href="/rider/dashboard" label="Back" />
                </div>

                {/* PERIOD SELECTOR */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {periodBtn('7days', 'Last 7 Days')}
                    {periodBtn('30days', 'Last 30 Days')}
                    {periodBtn('month', 'This Month')}
                </div>

                {/* SUMMARY CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Total Earnings</p>
                        <p className="text-2xl font-bold text-orange-500">
                            ₱{Number(totalEarnings).toFixed(2)}
                        </p>
                    </div>
                    <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Total Deliveries</p>
                        <p className="text-2xl font-bold text-zinc-900 dark:text-white">{totalDeliveries}</p>
                    </div>
                    <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Avg per Delivery</p>
                        <p className="text-2xl font-bold text-zinc-900 dark:text-white">
                            ₱{Number(avgPerDelivery).toFixed(2)}
                        </p>
                    </div>
                </div>

                {bestDay && (
                    <div className="bg-orange-500 rounded-lg p-5 mb-6 text-white flex items-center justify-between">
                        <div>
                            <p className="inline-flex items-center gap-1.5 text-xs opacity-90 uppercase tracking-wide mb-1">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                </svg>
                                <span>Best Day</span>
                            </p>
                            <p className="text-xl font-bold">{bestDay.date_formatted}</p>
                            <p className="text-sm opacity-90 mt-1">{bestDay.count} deliveries</p>
                        </div>
                        <p className="text-3xl font-bold">₱{Number(bestDay.total).toFixed(2)}</p>
                    </div>
                )}

                {/* CHART */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 mb-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="font-semibold text-zinc-900 dark:text-white">Earnings Trend</h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {fromLabel} → {toLabel}
                        </p>
                    </div>

                    {hasChartData ? (
                        <LineChart labels={chartLabels} data={chartData} label="Earnings (₱)" />
                    ) : (
                        <div className="py-12 text-center">
                            <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3 text-zinc-400">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                            </div>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">No earnings data yet</p>
                            <p className="text-xs text-zinc-400 mt-1">
                                Complete deliveries to see your earnings here
                            </p>
                        </div>
                    )}
                </div>

                {/* DAILY BREAKDOWN */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                    <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                        <h2 className="font-semibold text-zinc-900 dark:text-white">Daily Breakdown</h2>
                    </div>

                    {activeDays.length > 0 ? (
                        <>
                            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {activeDays.map((day) => (
                                    <div
                                        key={day.date}
                                        className="px-5 py-3 flex justify-between items-center hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
                                    >
                                        <div>
                                            <p className="text-sm font-medium text-zinc-900 dark:text-white">
                                                {day.label}
                                            </p>
                                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                                {day.count} {day.count === 1 ? 'delivery' : 'deliveries'}
                                            </p>
                                        </div>
                                        <p className="text-sm font-semibold text-orange-500">
                                            ₱{Number(day.total).toFixed(2)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                            <div className="px-5 py-4 bg-orange-500 flex justify-between items-center text-white">
                                <p className="text-sm font-medium">Total</p>
                                <p className="text-lg font-bold">₱{Number(totalEarnings).toFixed(2)}</p>
                            </div>
                        </>
                    ) : (
                        <div className="p-8 text-center text-zinc-500 dark:text-zinc-400 text-sm">
                            No deliveries yet in this period.
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
