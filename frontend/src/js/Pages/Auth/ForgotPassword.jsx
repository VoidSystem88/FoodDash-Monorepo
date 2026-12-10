import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';

export default function ForgotPassword() {
    const { data, setData, post, processing } = useForm({ email: '' });

    const submit = (e) => {
        e.preventDefault();
        post('/forgot-password');
    };

    return (
        <AuthLayout
            title="Forgot Password"
            subtitle="Reset your account password."
            cardFooter={
                <p className="text-sm text-gray-600">
                    Remember your password?{' '}
                    <Link href="/login" className="font-bold text-orange-600 hover:text-orange-700 transition">
                        Back to login
                    </Link>
                </p>
            }
        >
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Forgot your password?</h2>
            <p className="text-sm text-gray-500 mb-5">
                Enter your email and we&apos;ll send you a 6-digit code to reset your password.
            </p>

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">
                        Email Address
                    </label>
                    <input
                        type="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        autoFocus
                        placeholder="dashbite@gmail.com"
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 transition disabled:opacity-60"
                >
                    {processing ? 'Sending...' : 'Send Verification Code'}
                </button>
            </form>
        </AuthLayout>
    );
}
