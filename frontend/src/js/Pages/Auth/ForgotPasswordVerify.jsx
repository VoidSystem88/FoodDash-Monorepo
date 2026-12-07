import { Link, useForm } from '@inertiajs/react';
import AuthLayout from '../../Components/AuthLayout';
import { BackPillLink } from '../../Components/NavArrow';
import OtpInput from '../../Components/OtpInput';

export default function ForgotPasswordVerify({ email }) {
    const { data, setData, post, processing } = useForm({ otp: '' });
    const resendForm = useForm({});

    const submitOtp = () => {
        if (data.otp.length !== 6 || processing) return;
        post('/forgot-password/verify');
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitOtp();
    };

    const handleResend = (e) => {
        e.preventDefault();
        resendForm.post('/forgot-password/resend');
    };

    return (
        <AuthLayout
            title="Verify Reset Code"
            subtitle="Enter the 6-digit reset code from your email."
            cardFooter={
                <BackPillLink href="/forgot-password" label="Back to email" />
            }
        >
            <div className="text-center mb-6">
                <h2 className="text-lg font-bold text-gray-900 mb-1">Verify your code</h2>
                <p className="text-sm text-gray-500">
                    We sent a 6-digit code to <strong className="text-gray-700">{email}</strong>.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-3 text-center uppercase tracking-wide">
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
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl text-sm font-bold shadow-md hover:from-orange-600 hover:to-orange-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    {processing ? 'Verifying...' : 'Verify Code'}
                </button>
            </form>

            <form onSubmit={handleResend} className="mt-4">
                <button
                    type="submit"
                    disabled={resendForm.processing}
                    className="w-full text-sm text-gray-600 hover:text-orange-600 transition disabled:opacity-50"
                >
                    Resend verification code
                </button>
            </form>
        </AuthLayout>
    );
}
