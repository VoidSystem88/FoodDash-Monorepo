import { useEffect, useRef } from 'react';

export default function OtpInput({ value, onChange, onComplete }) {
    const refs = useRef([]);
    const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

    useEffect(() => {
        refs.current[0]?.focus();
    }, []);

    const updateAt = (index, char) => {
        const next = [...digits];
        next[index] = char;
        const joined = next.join('');
        onChange(joined);
        return joined;
    };

    const handleChange = (index, e) => {
        const cleaned = e.target.value.replace(/\D/g, '');
        if (!cleaned) {
            updateAt(index, '');
            return;
        }

        if (cleaned.length > 1) {
            const pasted = cleaned.slice(0, 6);
            onChange(pasted);
            const focusIdx = Math.min(pasted.length, 5);
            refs.current[focusIdx]?.focus();
            return;
        }

        updateAt(index, cleaned[0]);
        if (index < 5) {
            refs.current[index + 1]?.focus();
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace') {
            e.preventDefault();
            if (digits[index]) {
                updateAt(index, '');
            } else if (index > 0) {
                updateAt(index - 1, '');
                refs.current[index - 1]?.focus();
            }
            return;
        }

        if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            refs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < 5) {
            e.preventDefault();
            refs.current[index + 1]?.focus();
        } else if (e.key === 'Enter' && value.length === 6 && onComplete) {
            e.preventDefault();
            onComplete();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text');
        const pasted = text.replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        onChange(pasted);
        const focusIdx = Math.min(pasted.length, 5);
        refs.current[focusIdx]?.focus();
    };

    return (
        <div className="flex justify-center gap-2">
            {digits.map((digit, index) => (
                <input
                    key={index}
                    ref={(el) => (refs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleChange(index, e)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    onClick={(e) => e.target.select()}
                    aria-label={`OTP digit ${index + 1}`}
                    className="w-12 h-14 text-center text-xl font-bold text-zinc-900 bg-zinc-50 border-2 border-zinc-200 rounded-xl focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10 focus:outline-none transition"
                />
            ))}
        </div>
    );
}
