import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { BackPillLink } from '../../Components/NavArrow';

export default function Hours({ days: initialDays = [] }) {
    const [days, setDays] = useState(initialDays);
    const [saving, setSaving] = useState(false);

    const updateDay = (idx, patch) => {
        setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
    };

    const setAllDays = (isOpen, openTime = '09:00', closeTime = '21:00') => {
        setDays((prev) =>
            prev.map((d) => ({
                ...d,
                is_open: isOpen,
                open_time: openTime,
                close_time: closeTime,
            }))
        );
    };

    const submit = (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        router.patch(
            '/restaurant/hours',
            { days },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <AppLayout title="Operating Hours">
            <div className="max-w-3xl mx-auto space-y-5">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Operating Hours</h1>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                            I-set ang schedule ng iyong restaurant
                        </p>
                    </div>
                    <BackPillLink href="/restaurant/dashboard" label="Back" />
                </div>

                <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/50 rounded-2xl p-4 text-xs text-orange-800 dark:text-orange-300">
                    <strong>Auto Open/Close:</strong> Ang system ay mag-a-auto open/close ng iyong restaurant base sa
                    schedule. Ang manual toggle sa dashboard ay mag-o-override sa auto-toggle.
                </div>

                <form onSubmit={submit} className="space-y-3">
                    {days.map((day, idx) => (
                        <div
                            key={day.day_of_week}
                            className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                        >
                            <div className="flex items-center gap-3 sm:w-48 flex-shrink-0">
                                <input
                                    type="checkbox"
                                    checked={!!day.is_open}
                                    onChange={(e) => updateDay(idx, { is_open: e.target.checked })}
                                    className="w-5 h-5 accent-orange-500 cursor-pointer"
                                />
                                <div>
                                    <p className="font-bold text-neutral-900 dark:text-white">{day.day_name}</p>
                                    <p
                                        className={`text-xs font-semibold uppercase ${
                                            day.is_open ? 'text-orange-600' : 'text-neutral-400'
                                        }`}
                                    >
                                        {day.is_open ? 'Open' : 'Closed'}
                                    </p>
                                </div>
                            </div>

                            <div
                                className={`flex-1 flex items-center gap-3 ${
                                    !day.is_open ? 'opacity-40 pointer-events-none' : ''
                                }`}
                            >
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase mb-1">
                                        Open
                                    </label>
                                    <input
                                        type="time"
                                        value={day.open_time || '09:00'}
                                        onChange={(e) => updateDay(idx, { open_time: e.target.value })}
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white dark:[color-scheme:dark] rounded-xl px-3 py-2 text-sm"
                                    />
                                </div>
                                <span className="pt-5 text-neutral-400">→</span>
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase mb-1">
                                        Close
                                    </label>
                                    <input
                                        type="time"
                                        value={day.close_time || '21:00'}
                                        onChange={(e) => updateDay(idx, { close_time: e.target.value })}
                                        className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white dark:[color-scheme:dark] rounded-xl px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}

                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-4">
                        <p className="text-sm font-bold text-neutral-900 dark:text-white mb-3">Quick Actions</p>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setAllDays(true, '09:00', '21:00')}
                                className="text-xs bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-orange-500 hover:text-white px-4 py-2 rounded-lg font-semibold transition"
                            >
                                Open All (9AM–9PM)
                            </button>
                            <button
                                type="button"
                                onClick={() => setAllDays(true, '10:00', '22:00')}
                                className="text-xs bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-orange-500 hover:text-white px-4 py-2 rounded-lg font-semibold transition"
                            >
                                Open All (10AM–10PM)
                            </button>
                            <button
                                type="button"
                                onClick={() => setAllDays(false)}
                                className="text-xs bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 px-4 py-2 rounded-lg font-semibold"
                            >
                                Close All
                            </button>
                        </div>
                    </div>

                    <div className="pt-2 flex gap-2">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 sm:flex-none bg-gradient-to-r from-orange-500 to-orange-600 text-white px-8 py-3 rounded-xl font-semibold text-sm shadow-md disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : '✓ Save Schedule'}
                        </button>
                        <Link
                            href="/restaurant/dashboard"
                            className="flex-1 sm:flex-none border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] px-8 py-3 rounded-xl font-semibold text-sm text-center transition"
                        >
                            Cancel
                        </Link>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
