export default function Offline() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-dark-900 p-6 text-center">
            <div className="relative mb-7">
                <div className="absolute inset-0 bg-orange-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                <div className="relative bg-white dark:bg-dark-800 p-5 rounded-3xl shadow-xl border border-orange-100 dark:border-dark-700">
                    <img
                        src="/images/no-connection.png"
                        alt="No Connection"
                        className="w-20 h-20 object-contain"
                    />
                </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">No Connection</h1>
            <p className="text-gray-500 dark:text-neutral-400 mb-8 max-w-xs text-sm leading-relaxed">
                Oops! Looks like you lost your internet connection. Please check your network and try again.
            </p>
            <button
                onClick={() => window.location.reload()}
                className="flex items-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl shadow-lg shadow-orange-500/30 transition-transform active:scale-95"
            >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Try Again
            </button>
        </div>
    );
}
