import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';

export default function ResetPassword({ email }) {
    const { data, setData, post, processing } = useForm({
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post('/reset-password');
    };

    return (
        <AuthLayout
            title="Reset Password"
            subtitle="Set a new password for your account."
            cardFooter={
                <Link href="/login" className="text-sm font-semibold text-orange-600 hover:underline">
                    Back to login
                </Link>
            }
        >
            <h2 className="text-lg font-bold text-gray-900 mb-2">Set your new password</h2>
            <p className="text-sm text-gray-500 mb-5">
                Resetting password for <strong className="text-gray-700">{email}</strong>
            </p>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">
                        New Password
                    </label>
                    <input
                        type="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                        minLength={8}
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                    <p className="text-xs text-gray-500 mt-1">Minimum 8 characters.</p>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">
                        Confirm Password
                    </label>
                    <input
                        type="password"
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        required
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition"
                    />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 transition disabled:opacity-60"
                >
                    {processing ? 'Resetting...' : 'Reset Password'}
                </button>
            </form>
        </AuthLayout>
    );
}
