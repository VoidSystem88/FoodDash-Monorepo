import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useInertiaPolling } from '../../utils/polling';

const ONGOING_STATUSES = ['received', 'confirmed', 'preparing', 'finding_rider', 'rider_assigned', 'ready_for_pickup', 'picked_up', 'out_for_delivery'];
const FAILED_STATUSES = ['cancelled', 'rejected', 'no_rider'];
const ISSUE_PRESETS = [
    'Rider marked delivered, but food never arrived',
    'Order still has not arrived',
    'Rider is unreachable and order is missing',
];

const isOrderInOngoingTab = (o) =>
    ONGOING_STATUSES.includes(o.status) ||
    (o.status === 'delivered' && (o.can_confirm_received || o.has_delivery_issue));

export default function Orders({ orders = [] }) {
    const [tab, setTab] = useState('ongoing');
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [reviewTarget, setReviewTarget] = useState(null);
    const [rating, setRating] = useState(5);
    const [reviewTitle, setReviewTitle] = useState('');
    const [reviewBody, setReviewBody] = useState('');
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [receiveTarget, setReceiveTarget] = useState(null);
    const [receiving, setReceiving] = useState(false);
    const [issueTarget, setIssueTarget] = useState(null);
    const [issueReason, setIssueReason] = useState('');
    const [reportingIssue, setReportingIssue] = useState(false);

    const hasOngoing = orders.some(isOrderInOngoingTab);
    useInertiaPolling(
        ['orders'],
        5000,
        hasOngoing && !cancelTarget && !reviewTarget && !receiveTarget && !issueTarget
    );

    const filtered = orders.filter((o) => {
        if (tab === 'ongoing') return isOrderInOngoingTab(o);
        if (tab === 'delivered') return o.status === 'delivered' && !o.can_confirm_received && !o.has_delivery_issue;
        return FAILED_STATUSES.includes(o.status);
    });

    const submitCancel = (e) => {
        e.preventDefault();
        if (!cancelTarget || !cancelReason.trim()) return;
        router.post(
            `/orders/${cancelTarget.id}/cancel`,
            { cancellation_reason: cancelReason },
            {
                onSuccess: () => {
                    setCancelTarget(null);
                    setCancelReason('');
                },
            }
        );
    };

    const submitReview = (e) => {
        e.preventDefault();
        if (!reviewTarget) return;
        router.post(
            `/orders/${reviewTarget.id}/review`,
            {
                rating,
                title: reviewTitle || null,
                body: reviewBody,
                is_anonymous: isAnonymous,
            },
            {
                onSuccess: () => {
                    setReviewTarget(null);
                    setRating(5);
                    setReviewTitle('');
                    setReviewBody('');
                    setIsAnonymous(false);
                },
            }
        );
    };

    const submitReceive = () => {
        if (!receiveTarget || receiving) return;
        setReceiving(true);
        router.post(
            `/orders/${receiveTarget.id}/receive`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setReceiveTarget(null);
                    setTab('delivered');
                },
                onFinish: () => setReceiving(false),
            }
        );
    };

    const submitIssue = (e) => {
        e.preventDefault();
        if (!issueTarget || issueReason.trim().length < 5 || reportingIssue) return;
        setReportingIssue(true);
        router.post(
            `/orders/${issueTarget.id}/not-received`,
            { reason: issueReason.trim() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIssueTarget(null);
                    setIssueReason('');
                },
                onFinish: () => setReportingIssue(false),
            }
        );
    };

    return (
        <AppLayout title="My Orders">
            <div className="max-w-4xl mx-auto space-y-5">
                <div className="flex justify-between items-center gap-3">
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-neutral-100 leading-tight">
                            My Orders
                        </h1>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1 leading-snug">
                            Track active orders and view past deliveries
                        </p>
                    </div>
                    <Link
                        href="/restaurants"
                        className="inline-flex items-center justify-center whitespace-nowrap shrink-0 bg-orange-600 text-white px-3.5 py-2 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold hover:bg-orange-700 transition shadow-sm"
                    >
                        + Order Food
                    </Link>
                </div>

                {/* TABS */}
                <div className="flex items-center gap-1.5 sm:gap-2 border-b border-gray-200 dark:border-dark-700 pb-2.5 overflow-x-auto">
                    {[
                        { id: 'ongoing', label: 'Ongoing' },
                        { id: 'delivered', label: 'Delivered' },
                        { id: 'failed', label: 'Cancelled / Failed' },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`whitespace-nowrap shrink-0 px-3.5 py-2 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition ${
                                tab === t.id
                                    ? 'bg-orange-600 text-white shadow'
                                    : 'text-gray-600 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-dark-800'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {filtered.length === 0 ? (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-12 text-center">
                        <p className="text-gray-500 dark:text-neutral-400 mb-4">No orders in this tab.</p>
                        <Link
                            href="/restaurants"
                            className="inline-flex bg-orange-600 text-white px-5 py-2 rounded-xl text-sm font-semibold"
                        >
                            Browse Restaurants
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {filtered.map((order) => (
                            <div
                                key={order.id}
                                className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-4 sm:p-5 space-y-3 shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-2.5">
                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-900 dark:text-neutral-100 truncate">
                                            {order.restaurant_name}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
                                            Order #{order.id} · {order.created_at_human}
                                        </p>
                                    </div>
                                    <span
                                        className={`whitespace-nowrap shrink-0 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold uppercase ${
                                            order.has_delivery_issue ||
                                            ['rejected', 'cancelled', 'no_rider'].includes(order.status)
                                                ? 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                                : order.is_confirmed_received
                                                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                                    : order.status === 'delivered' && order.can_confirm_received
                                                        ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                                        : 'bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                                        }`}
                                    >
                                        {order.has_delivery_issue
                                            ? 'Not Received'
                                            : order.is_confirmed_received
                                                ? 'Order Received'
                                                : order.status === 'delivered' && order.can_confirm_received
                                                    ? 'Confirm Receipt'
                                                    : order.status.replace(/_/g, ' ')}
                                    </span>
                                </div>

                                {order.status === 'rejected' && (
                                    <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 space-y-1">
                                        <p className="font-bold flex items-center gap-1.5 text-red-800 dark:text-red-200">
                                            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                            </svg>
                                            Order Rejected by Restaurant
                                        </p>
                                        <p>
                                            <span className="font-semibold">Reason:</span>{' '}
                                            {order.rejection_reason || 'No reason provided by the restaurant.'}
                                        </p>
                                    </div>
                                )}

                                {order.status === 'cancelled' && order.cancellation_reason && (
                                    <div className="rounded-xl bg-gray-50 dark:bg-dark-850 border border-gray-200 dark:border-dark-700 px-3.5 py-2.5 text-xs text-gray-700 dark:text-neutral-300">
                                        <span className="font-semibold">Cancellation Reason:</span>{' '}
                                        {order.cancellation_reason}
                                    </div>
                                )}

                                {order.status === 'no_rider' && (
                                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                                        No rider was available to accept this delivery request.
                                    </div>
                                )}

                                {order.status === 'delivered' && order.can_confirm_received && !order.has_delivery_issue && (
                                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                                        Rider marked this order as delivered. Please confirm <strong>Order Received</strong> or report if it didn&apos;t arrive.
                                    </div>
                                )}

                                {order.has_delivery_issue && (
                                    <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 space-y-0.5">
                                        <p className="font-semibold">
                                            Non-delivery reported ({order.delivery_issue_reported_at_human})
                                        </p>
                                        {order.delivery_issue_reason && <p>{order.delivery_issue_reason}</p>}
                                    </div>
                                )}

                                <div className="text-xs text-gray-600 dark:text-neutral-300 space-y-0.5">
                                    {order.items.map((item) => (
                                        <p key={item.id}>
                                            {item.quantity}× {item.name}
                                        </p>
                                    ))}
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-dark-700 flex-wrap gap-2">
                                    <p className="font-bold text-gray-900 dark:text-neutral-100">
                                        ₱{Number(order.total_amount).toFixed(2)}
                                    </p>

                                    <div className="flex items-center gap-2 flex-wrap">
                                        <Link
                                            href={`/orders/${order.id}`}
                                            className="px-3.5 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition"
                                        >
                                            {['rejected', 'cancelled', 'no_rider'].includes(order.status)
                                                ? 'View Details'
                                                : 'Track Order'}
                                        </Link>

                                        {['rejected', 'no_rider'].includes(order.status) && order.restaurant_id && (
                                            <Link
                                                href={`/restaurants/${order.restaurant_id}`}
                                                className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-dark-600 text-gray-700 dark:text-neutral-300 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-dark-850 transition"
                                            >
                                                View Store
                                            </Link>
                                        )}

                                        {order.can_chat && (
                                            <Link
                                                href={`/chat/${order.id}`}
                                                className="px-3.5 py-1.5 rounded-xl border border-orange-500 text-orange-600 text-xs font-semibold hover:bg-orange-50 transition"
                                            >
                                                Chat Rider
                                            </Link>
                                        )}

                                        {order.can_cancel && (
                                            <button
                                                type="button"
                                                onClick={() => setCancelTarget(order)}
                                                className="px-3.5 py-1.5 rounded-xl border border-red-300 text-red-600 text-xs font-semibold hover:bg-red-50 transition"
                                            >
                                                Cancel
                                            </button>
                                        )}

                                        {order.can_confirm_received && (
                                            <button
                                                type="button"
                                                onClick={() => setReceiveTarget(order)}
                                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                                            >
                                                {order.has_delivery_issue ? 'I Received It Now' : 'Order Received'}
                                            </button>
                                        )}

                                        {order.can_report_not_received && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIssueTarget(order);
                                                    setIssueReason('');
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl border border-red-300 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                                            >
                                                Didn&apos;t Arrive
                                            </button>
                                        )}

                                        {order.status === 'delivered' && !order.has_delivery_issue && (
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/orders/${order.id}/reorder`)}
                                                className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-dark-600 text-gray-700 dark:text-neutral-300 text-xs font-semibold hover:bg-gray-50 transition"
                                            >
                                                Reorder
                                            </button>
                                        )}

                                        {order.can_review && (
                                            <button
                                                type="button"
                                                onClick={() => setReviewTarget(order)}
                                                className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition"
                                            >
                                                Write Review
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* CANCEL MODAL */}
                {cancelTarget && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => setCancelTarget(null)}
                    >
                        <form
                            onSubmit={submitCancel}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                Cancel Order #{cancelTarget.id}
                            </h3>
                            <textarea
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                required
                                rows={3}
                                placeholder="Why are you cancelling?"
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl p-3 text-sm"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCancelTarget(null)}
                                    className="flex-1 border border-gray-300 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Confirm Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* REVIEW MODAL */}
                {reviewTarget && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => setReviewTarget(null)}
                    >
                        <form
                            onSubmit={submitReview}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                Review {reviewTarget.restaurant_name}
                            </h3>
                            <div className="flex gap-2 text-2xl">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setRating(star)}
                                        className={star <= rating ? 'text-amber-500' : 'text-gray-300'}
                                    >
                                        ★
                                    </button>
                                ))}
                            </div>
                            <input
                                type="text"
                                value={reviewTitle}
                                onChange={(e) => setReviewTitle(e.target.value)}
                                placeholder="Title (optional)"
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl px-3 py-2 text-sm"
                            />
                            <textarea
                                value={reviewBody}
                                onChange={(e) => setReviewBody(e.target.value)}
                                required
                                minLength={10}
                                rows={3}
                                placeholder="Share your experience (min 10 characters)..."
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl p-3 text-sm"
                            />
                            <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-xl border border-gray-200 dark:border-dark-600 px-3 py-2.5 bg-gray-50 dark:bg-dark-850/60">
                                <input
                                    type="checkbox"
                                    checked={isAnonymous}
                                    onChange={(e) => setIsAnonymous(e.target.checked)}
                                    className="mt-0.5 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                                />
                                <span className="text-xs leading-snug">
                                    <span className="block font-semibold text-gray-800 dark:text-neutral-200">
                                        Send as anonymous
                                    </span>
                                    <span className="text-gray-500 dark:text-neutral-400">
                                        Your name and profile photo will be hidden on the restaurant's reviews.
                                    </span>
                                </span>
                            </label>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setReviewTarget(null);
                                        setIsAnonymous(false);
                                    }}
                                    className="flex-1 border border-gray-300 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 bg-orange-600 text-white py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Submit Review
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* ORDER RECEIVED CONFIRM MODAL */}
                {receiveTarget && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => !receiving && setReceiveTarget(null)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                Confirm Order Received?
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-neutral-300">
                                Only confirm if your food from <strong>{receiveTarget.restaurant_name}</strong> (Order #{receiveTarget.id}) has actually arrived in your hands.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={receiving}
                                    onClick={() => setReceiveTarget(null)}
                                    className="flex-1 border border-gray-300 dark:border-dark-600 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Not Yet
                                </button>
                                <button
                                    type="button"
                                    disabled={receiving}
                                    onClick={submitReceive}
                                    className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    {receiving ? 'Confirming...' : 'Yes, Order Received'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ORDER DIDN'T ARRIVE MODAL */}
                {issueTarget && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => !reportingIssue && setIssueTarget(null)}
                    >
                        <form
                            onSubmit={submitIssue}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                    Order Didn&apos;t Arrive (#{issueTarget.id})
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">
                                    This alerts the restaurant, rider, and support team immediately.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {ISSUE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setIssueReason(preset)}
                                        className={`text-left text-xs px-2.5 py-1.5 rounded-lg border transition ${
                                            issueReason === preset
                                                ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-semibold'
                                                : 'border-gray-200 dark:border-dark-600 text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-dark-850'
                                        }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>

                            <textarea
                                value={issueReason}
                                onChange={(e) => setIssueReason(e.target.value)}
                                required
                                minLength={5}
                                rows={3}
                                placeholder="Describe what happened (min 5 characters)..."
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl p-3 text-sm"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={reportingIssue}
                                    onClick={() => setIssueTarget(null)}
                                    className="flex-1 border border-gray-300 dark:border-dark-600 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={reportingIssue || issueReason.trim().length < 5}
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                                >
                                    {reportingIssue ? 'Sending...' : 'Report Not Received'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
