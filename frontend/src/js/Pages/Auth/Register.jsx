import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';

const ROLES = [
    {
        id: 'customer',
        label: 'Customer',
        icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
    },
    {
        id: 'restaurant',
        label: 'Restaurant',
        icon: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
    },
    {
        id: 'rider',
        label: 'Rider',
        icon: 'M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0',
    },
];

export default function Register() {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { data, setData, post, processing } = useForm({
        role: 'customer',
        name: '',
        email: '',
        phone: '',
        restaurant_name: '',
        restaurant_address: '',
        latitude: '',
        longitude: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <>
            <form onSubmit={submit} className="space-y-5">
                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-2 uppercase tracking-wide">
                        Account Type
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        {ROLES.map((r) => {
                            const active = data.role === r.id;
                            return (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => setData('role', r.id)}
                                    className={`border-2 rounded-xl p-3 text-center transition-all duration-300 ${
                                        active
                                            ? 'border-orange-500 bg-orange-50 shadow-sm scale-[1.02]'
                                            : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/70'
                                    }`}
                                >
                                    <svg
                                        className={`w-6 h-6 mx-auto mb-1.5 transition-transform duration-300 ${
                                            active ? 'text-orange-500 scale-110' : 'text-zinc-400'
                                        }`}
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" d={r.icon} />
                                    </svg>
                                    <p className={`text-xs font-semibold transition-colors ${active ? 'text-orange-600' : 'text-zinc-600'}`}>
                                        {r.label}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                        Full Name
                    </label>
                    <input
                        type="text"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                        placeholder="Juan Dela Cruz"
                        className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                        Email Address
                    </label>
                    <input
                        type="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        placeholder="dashbite@gmail.com"
                        className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                        Phone Number
                    </label>
                    <input
                        type="text"
                        value={data.phone}
                        onChange={(e) => setData('phone', e.target.value)}
                        placeholder="09171234567"
                        className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                </div>

                {data.role === 'restaurant' && (
                    <div className="space-y-4 p-4 bg-orange-50 border border-orange-200 rounded-xl animate-auth-reveal">
                        <p className="text-xs font-bold text-orange-700 uppercase tracking-wide">
                            Restaurant Information
                        </p>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                                Restaurant Name
                            </label>
                            <input
                                type="text"
                                value={data.restaurant_name}
                                onChange={(e) => setData('restaurant_name', e.target.value)}
                                required
                                placeholder="e.g. PizzaKid"
                                className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                                Restaurant Address
                            </label>
                            <input
                                type="text"
                                value={data.restaurant_address}
                                onChange={(e) => setData('restaurant_address', e.target.value)}
                                required
                                placeholder="Street, city"
                                className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                                    Latitude
                                </label>
                                <input
                                    type="text"
                                    value={data.latitude}
                                    onChange={(e) => setData('latitude', e.target.value)}
                                    placeholder="8.4822"
                                    className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                                    Longitude
                                </label>
                                <input
                                    type="text"
                                    value={data.longitude}
                                    onChange={(e) => setData('longitude', e.target.value)}
                                    placeholder="124.6472"
                                    className="w-full border border-zinc-300 rounded-xl px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white"
                                />
                            </div>
                        </div>
                    </div>
                )}

                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                        Password
                    </label>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            required
                            minLength={8}
                            placeholder="Minimum 8 characters"
                            className="w-full border border-zinc-300 rounded-xl px-4 pr-12 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-orange-500 text-xs font-medium"
                        >
                            {showPassword ? 'Hide' : 'Show'}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wide">
                        Confirm Password
                    </label>
                    <div className="relative">
                        <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            required
                            placeholder="Re-enter password"
                            className="w-full border border-zinc-300 rounded-xl px-4 pr-12 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-orange-500 text-xs font-medium"
                        >
                            {showConfirmPassword ? 'Hide' : 'Show'}
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 hover:shadow-lg transition transform disabled:opacity-60"
                >
                    {processing ? 'Creating Account...' : 'Create Account'}
                </button>
            </form>

            <div className="mt-5 p-3 bg-zinc-50 border border-zinc-200 rounded-xl flex gap-2">
                <svg className="w-4 h-4 text-zinc-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-xs text-zinc-600 leading-relaxed">
                    Restaurant and rider accounts require admin approval before you can log in. Customers can start ordering right away.
                </p>
            </div>
        </>
    );
}

Register.layout = (page) => (
    <AuthLayout
        title="Create Account"
        subtitle="Join us in just a few steps."
        transitionDirection="right"
        authMode="register"
        showAllErrors
        cardFooter={
            <p className="text-sm text-zinc-600">
                Already have an account?{' '}
                <Link href="/login" className="font-bold text-orange-600 hover:text-orange-700 transition">
                    Sign In
                </Link>
            </p>
        }
    >
        {page}
    </AuthLayout>
);
