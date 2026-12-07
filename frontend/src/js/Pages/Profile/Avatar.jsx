import { useState } from 'react';
import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { BackPillLink } from '../../Components/NavArrow';

export default function Avatar({ user }) {
    const [avatarUrl, setAvatarUrl] = useState(user.avatar_url || '');
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError('');
        setMessage('');
        setUploading(true);

        const formData = new FormData();
        formData.append('avatar', file);

        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
            const res = await fetch('/profile/avatar', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: formData,
            });
            const data = await res.json();
            if (data.ok) {
                setAvatarUrl(data.avatar_url);
                setMessage(data.message || 'Profile picture updated!');
                router.reload({ only: ['auth'] });
            } else {
                setError(data.message || 'Upload failed.');
            }
        } catch {
            setError('Failed to upload image.');
        } finally {
            setUploading(false);
        }
    };

    const removeAvatar = () => {
        router.delete('/profile/avatar', {
            onSuccess: () => setAvatarUrl(''),
        });
    };

    return (
        <AppLayout title="Profile Picture">
            <div className="max-w-md mx-auto space-y-5">
                <BackPillLink href="/profile" label="Profile" />

                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-6 text-center space-y-5">
                    <h1 className="text-xl font-bold text-gray-900 dark:text-neutral-100">Profile Picture</h1>

                    <div className="flex justify-center">
                        {avatarUrl ? (
                            <img
                                src={avatarUrl}
                                alt={user.name}
                                className="w-28 h-28 aspect-square flex-shrink-0 rounded-full object-cover border-4 border-orange-500 shadow-md"
                            />
                        ) : (
                            <div
                                className={`w-28 h-28 aspect-square flex-shrink-0 rounded-full ${user.avatar_color} flex items-center justify-center text-white text-3xl font-bold shadow-md`}
                            >
                                {user.initials}
                            </div>
                        )}
                    </div>

                    {message && <p className="text-xs text-green-600 font-semibold">{message}</p>}
                    {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

                    <label className="block cursor-pointer bg-orange-600 hover:bg-orange-700 text-white py-2.5 px-4 rounded-xl text-sm font-semibold transition">
                        {uploading ? 'Uploading...' : 'Choose Image (Max 5MB)'}
                        <input
                            type="file"
                            accept="image/jpeg,image/jpg,image/png,image/webp"
                            onChange={handleUpload}
                            disabled={uploading}
                            className="hidden"
                        />
                    </label>

                    {avatarUrl && (
                        <button
                            type="button"
                            onClick={removeAvatar}
                            className="w-full border border-red-300 text-red-600 py-2.5 rounded-xl text-sm font-semibold hover:bg-red-50 transition"
                        >
                            Remove Profile Picture
                        </button>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
