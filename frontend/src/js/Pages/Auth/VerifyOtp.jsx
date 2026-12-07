import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';
import OtpInput from '../../Components/OtpInput';

export default function VerifyOtp({ email }) {
    const { data, setData, post, processing } = useForm({ otp: '' });
    const resendForm = useForm({});

    const submitOtp = () => {
        if (data.otp.length !== 6 || processing) return;
        post('/verify-otp');
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitOtp();
    };

    const handleResend = (e) => {
        e.preventDefault();
        resendForm.post('/verify-otp/resend');
    };

    return (
        <AuthLayout
            title="Verify Email"
            subtitle="Verify your email to continue."
            cardFooter={
                <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-700 transition"
                >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    Back to sign in
                </Link>
            }
        >
            <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 mb-3">
                    <svg className="w-7 h-7 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                    </svg>
                </div>
                <h1 className="text-lg font-bold text-zinc-900">Check your email</h1>
                <p className="text-sm text-zinc-500 mt-1">We sent a 6-digit code to</p>
                <p className="text-sm font-semibold text-zinc-900 truncate">{email || 'your email'}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-3 text-center uppercase tracking-wide">
                        Verification Code
                    </label>
                    <OtpInput
                        value={data.otp}
                        onChange={(val) => setData('otp', val)}
                        onComplete={submitOtp}
                    />
                </div>

                <button
                    type="submit"
                    disabled={data.otp.length !== 6 || processing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 hover:shadow-lg transition transform disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {processing ? 'Verifying...' : 'Verify Email'}
                </button>
            </form>

            <form onSubmit={handleResend} className="mt-3">
                <button
                    type="submit"
                    disabled={resendForm.processing}
                    className="w-full text-xs font-semibold text-zinc-500 hover:text-orange-600 transition py-2 disabled:opacity-50"
                >
                    Didn&apos;t receive the code? <span className="text-orange-600 underline">Resend</span>
                </button>
            </form>
        </AuthLayout>
    );
}
