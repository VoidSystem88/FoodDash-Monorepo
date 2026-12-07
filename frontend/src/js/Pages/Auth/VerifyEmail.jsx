import { router, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';

export default function VerifyEmail() {
    const resendForm = useForm({});

    const handleResend = (e) => {
        e.preventDefault();
        resendForm.post('/email/verification-notification');
    };

    const handleLogout = (e) => {
        e.preventDefault();
        localStorage.removeItem('theme');
        document.documentElement.classList.remove('dark');
        router.post('/logout');
    };

    return (
        <AuthLayout title="Verify Email" subtitle="Verify your email address.">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Verify your email</h2>
            <p className="text-sm text-gray-500 mb-5">
                We sent a verification link to your email. Please check your inbox and click the link.
            </p>

            <form onSubmit={handleResend} className="space-y-3">
                <button
                    type="submit"
                    disabled={resendForm.processing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 transition disabled:opacity-60"
                >
                    {resendForm.processing ? 'Sending...' : 'Resend Verification Email'}
                </button>
            </form>

            <form onSubmit={handleLogout} className="mt-4 text-center">
                <button type="submit" className="text-sm text-gray-500 hover:text-gray-700 transition">
                    Logout
                </button>
            </form>
        </AuthLayout>
    );
}
