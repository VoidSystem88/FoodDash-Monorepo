import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import Pagination from '../../Components/Pagination';
import { BackPillLink } from '../../Components/NavArrow';

export default function Reviews({
    restaurant = {},
    reviews = { data: [], links: [], total: 0 },
    stats = {},
    filters = {},
}) {
    const { errors = {} } = usePage().props;
    const [rating, setRating] = useState(filters.rating || '');
    const [status, setStatus] = useState(filters.status || '');
    const [openReplyId, setOpenReplyId] = useState(null);
    const [replyBody, setReplyBody] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const items = reviews.data || [];

    const applyFilter = (e) => {
        e.preventDefault();
        const params = {};
        if (rating) params.rating = rating;
        if (status) params.status = status;
        router.get('/restaurant/reviews', params, { preserveScroll: true });
    };

    const submitReply = (e, reviewId) => {
        e.preventDefault();
        if (submitting || replyBody.trim().length < 5) return;
        setSubmitting(true);
        router.post(
            `/restaurant/reviews/${reviewId}/reply`,
            { body: replyBody.trim() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOpenReplyId(null);
                    setReplyBody('');
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    return (
        <AppLayout title="Customer Reviews">
            <div className="max-w-4xl mx-auto space-y-5">
                {/* HERO HEADER */}
                <div className="relative overflow-hidden bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 shadow-xl">
                    <div className="relative h-32 overflow-hidden">
                        {restaurant.cover_image_url ? (
                            <img
                                src={restaurant.cover_image_url}
                                alt={restaurant.name}
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-yellow-500 via-amber-500 to-orange-500" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                        <div className="absolute top-4 left-4 z-10">
                            <BackPillLink href="/restaurant/dashboard" label="" onLight />
                        </div>
                        <div className="absolute top-4 right-4 bg-white/90 dark:bg-dark-800/90 rounded-full px-3 py-1.5 shadow-lg">
                            <span className="text-xs font-bold uppercase text-gray-700 dark:text-neutral-300">
                                {stats.total ?? 0} Reviews
                            </span>
                        </div>
                    </div>

                    <div className="relative z-10 px-6 -mt-10">
                        <div className="flex items-end gap-4 mb-5">
                            <div className="w-20 h-20 rounded-2xl bg-white dark:bg-dark-800 border-4 border-white dark:border-dark-800 shadow-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {restaurant.profile_image_url ? (
                                    <img
                                        src={restaurant.profile_image_url}
                                        alt={restaurant.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <svg className="w-9 h-9 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                    </svg>
                                )}
                            </div>
                            <div className="flex-1 pb-1 min-w-0">
                                <p className="text-xs text-gray-500 dark:text-neutral-400 uppercase font-medium">Restaurant</p>
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-neutral-100 truncate">
                                    Customer Reviews
                                </h1>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pb-6 border-t border-gray-100 dark:border-dark-700 pt-5">
                            <div>
                                <p className="text-[10px] text-gray-500 dark:text-neutral-400 uppercase font-medium">Average Rating</p>
                                <p className="text-xl font-bold text-gray-900 dark:text-neutral-100 mt-1">
                                    {stats.avg ?? 0} <span className="text-yellow-400">★</span>
                                </p>
                            </div>
                            <div className="md:border-l border-gray-100 dark:border-dark-700 md:pl-3">
                                <p className="text-[10px] text-gray-500 dark:text-neutral-400 uppercase font-medium">Total</p>
                                <p className="text-xl font-bold text-gray-900 dark:text-neutral-100 mt-1">
                                    {stats.total ?? 0}
                                </p>
                            </div>
                            <div className="md:border-l border-gray-100 dark:border-dark-700 md:pl-3">
                                <p className="text-[10px] text-gray-500 dark:text-neutral-400 uppercase font-medium">Replied</p>
                                <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">{stats.replied ?? 0}</p>
                            </div>
                            <div className="md:border-l border-gray-100 dark:border-dark-700 md:pl-3">
                                <p className="text-[10px] text-gray-500 dark:text-neutral-400 uppercase font-medium">Unreplied</p>
                                <p className="text-xl font-bold text-orange-600 dark:text-orange-400 mt-1">{stats.unreplied ?? 0}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* FILTERS */}
                <form
                    onSubmit={applyFilter}
                    className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-5"
                >
                    <p className="text-sm font-semibold text-gray-900 dark:text-neutral-100 mb-4">Filters</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                                Rating
                            </label>
                            <select
                                value={rating}
                                onChange={(e) => setRating(e.target.value)}
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 text-gray-900 dark:text-neutral-100 rounded-xl px-3 py-2.5 text-sm"
                            >
                                <option value="">All Ratings</option>
                                {[5, 4, 3, 2, 1].map((r) => (
                                    <option key={r} value={String(r)}>
                                        {'★'.repeat(r)} ({r})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                                Reply Status
                            </label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 text-gray-900 dark:text-neutral-100 rounded-xl px-3 py-2.5 text-sm"
                            >
                                <option value="">All</option>
                                <option value="replied">Replied</option>
                                <option value="unreplied">Unreplied</option>
                            </select>
                        </div>
                        <div className="flex items-end gap-2">
                            <button
                                type="submit"
                                className="flex-1 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-md"
                            >
                                Apply
                            </button>
                            <Link
                                href="/restaurant/reviews"
                                className="px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-neutral-300 border border-gray-300 dark:border-dark-600 rounded-xl"
                            >
                                Reset
                            </Link>
                        </div>
                    </div>
                </form>

                {errors.body && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-xl text-sm">
                        {errors.body}
                    </div>
                )}

                {/* REVIEWS LIST */}
                {items.length === 0 ? (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-12 text-center">
                        <h3 className="font-semibold text-gray-900 dark:text-neutral-100 mb-1">No reviews yet</h3>
                        <p className="text-sm text-gray-500 dark:text-neutral-400">Customer reviews will appear here</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {items.map((rev) => (
                            <div
                                key={rev.id}
                                className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden"
                            >
                                <div className="px-5 py-4 border-b border-gray-100 dark:border-dark-700 flex items-start gap-3">
                                    {rev.user.avatar_url ? (
                                        <img
                                            src={rev.user.avatar_url}
                                            alt={rev.user.name}
                                            className="w-11 h-11 rounded-full object-cover flex-shrink-0"
                                        />
                                    ) : (
                                        <div
                                            className={`w-11 h-11 rounded-full ${rev.user.avatar_color} flex items-center justify-center text-white text-sm font-bold flex-shrink-0`}
                                        >
                                            {rev.user.initials}
                                        </div>
                                    )}

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <p className="font-bold text-gray-900 dark:text-neutral-100">
                                                {rev.user.name}
                                            </p>
                                            {rev.is_anonymous && (
                                                <span className="text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-2 py-0.5 rounded-full font-bold uppercase">
                                                    Anonymous
                                                </span>
                                            )}
                                            {rev.is_verified_purchase && (
                                                <span className="text-[10px] bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full font-bold uppercase">
                                                    ✓ Verified
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-yellow-400 text-sm">
                                                {'★'.repeat(rev.rating)}
                                                <span className="text-gray-300 dark:text-dark-600">{'★'.repeat(5 - rev.rating)}</span>
                                            </span>
                                            <span className="text-xs text-gray-500 dark:text-neutral-400">{rev.time_ago}</span>
                                        </div>
                                    </div>

                                    {rev.reply ? (
                                        <span className="text-[10px] bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 px-2 py-1 rounded-full font-bold uppercase">
                                            Replied
                                        </span>
                                    ) : (
                                        <span className="text-[10px] bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 px-2 py-1 rounded-full font-bold uppercase">
                                            Awaiting Reply
                                        </span>
                                    )}
                                </div>

                                <div className="p-5">
                                    {rev.title && (
                                        <p className="font-bold text-gray-900 dark:text-neutral-100 mb-2">
                                            {rev.title}
                                        </p>
                                    )}
                                    <p className="text-gray-700 dark:text-neutral-300 whitespace-pre-wrap text-sm">
                                        {rev.body}
                                    </p>

                                    {rev.image_urls.length > 0 && (
                                        <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                                            {rev.image_urls.map((url, idx) => (
                                                <img
                                                    key={idx}
                                                    src={url}
                                                    alt="Review"
                                                    className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                                                />
                                            ))}
                                        </div>
                                    )}

                                    <p className="text-xs text-gray-500 mt-3">Order #{rev.order_id}</p>
                                </div>

                                {rev.reply ? (
                                    <div className="px-5 pb-5">
                                        <div className="ml-6 p-4 bg-orange-50 dark:bg-orange-950/20 rounded-xl border-l-4 border-orange-500">
                                            <div className="flex items-center justify-between mb-1">
                                                <p className="text-xs font-bold text-orange-700 dark:text-orange-300 uppercase">
                                                    Your Reply
                                                </p>
                                                <span className="text-[10px] text-orange-600">
                                                    {rev.reply.created_at_human}
                                                </span>
                                            </div>
                                            <p className="text-sm text-gray-700 dark:text-neutral-300">
                                                {rev.reply.body}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="px-5 pb-5">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setOpenReplyId(openReplyId === rev.id ? null : rev.id);
                                                setReplyBody('');
                                            }}
                                            className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-2.5 rounded-xl font-semibold text-sm shadow-md"
                                        >
                                            {openReplyId === rev.id ? 'Cancel' : 'Reply to Review'}
                                        </button>

                                        {openReplyId === rev.id && (
                                            <form
                                                onSubmit={(e) => submitReply(e, rev.id)}
                                                className="mt-3 space-y-3"
                                            >
                                                <textarea
                                                    rows={3}
                                                    minLength={5}
                                                    maxLength={1000}
                                                    required
                                                    value={replyBody}
                                                    onChange={(e) => setReplyBody(e.target.value)}
                                                    placeholder="Write your reply (at least 5 characters)..."
                                                    className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 text-gray-900 dark:text-neutral-100 rounded-xl px-3 py-2.5 text-sm"
                                                />
                                                <button
                                                    type="submit"
                                                    disabled={submitting || replyBody.trim().length < 5}
                                                    className="bg-orange-600 text-white px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-50"
                                                >
                                                    {submitting ? 'Posting...' : 'Post Reply'}
                                                </button>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                <Pagination links={reviews.links} />
            </div>
        </AppLayout>
    );
}
