import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePage } from '@inertiajs/react';

const POS_STORAGE_KEY = 'fooddash_ai_bubble_pos_v3';
const IDLE_SINK_MS = 3000;
const EDGE_MARGIN = 12;
const DRAG_THRESHOLD = 6;

const normalizeAiSpacing = (raw) => {
    if (!raw) return '';
    return String(raw)
        // Add space if a Peso price is immediately followed by a letter or opening parenthesis without space
        .replace(/(₱\s?\d[\d,]*(?:\.\d{1,2})?)([A-Za-z(])/g, '$1 — $2')
        // Ensure space after bullet markers if missing
        .replace(/^([-*•])([^\s])/gm, '$1 $2')
        .replace(/^(\d+\.)([^\s])/gm, '$1 $2')
        .trim();
};

const renderInlineParts = (text, keyPrefix) => {
    // Split on **bold** segments or Peso prices like ₱250 / ₱1,200.50
    const tokenRegex = /(\*\*[^*]+\*\*|₱\s?\d[\d,]*(?:\.\d{1,2})?)/g;
    const parts = text.split(tokenRegex).filter((p) => p !== '');

    return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
                <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-gray-900 dark:text-white">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith('₱')) {
            return (
                <span
                    key={`${keyPrefix}-${idx}`}
                    className="inline-block font-bold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-1.5 py-0.5 rounded-md mx-0.5 whitespace-nowrap"
                >
                    {part.replace(/\s+/g, '')}
                </span>
            );
        }
        return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
    });
};

function FormattedAiMessage({ content }) {
    const normalized = normalizeAiSpacing(content);
    const lines = normalized.split(/\r?\n/);

    return (
        <div className="space-y-1.5 text-[13px] leading-relaxed">
            {lines.map((line, i) => {
                const trimmed = line.trim();
                if (!trimmed) {
                    return <div key={`gap-${i}`} className="h-1" />;
                }

                const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
                if (headingMatch) {
                    return (
                        <p key={`h-${i}`} className="font-bold text-gray-900 dark:text-white pt-1">
                            {renderInlineParts(headingMatch[1], `hi-${i}`)}
                        </p>
                    );
                }

                const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
                if (bulletMatch) {
                    return (
                        <div key={`b-${i}`} className="flex items-start gap-2 pl-0.5 py-0.5">
                            <span className="mt-2 w-1.5 h-1.5 rounded-full bg-orange-500 flex-shrink-0" />
                            <div className="flex-1 min-w-0">{renderInlineParts(bulletMatch[1], `bi-${i}`)}</div>
                        </div>
                    );
                }

                const numberedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
                if (numberedMatch) {
                    return (
                        <div key={`n-${i}`} className="flex items-start gap-2 pl-0.5 py-0.5">
                            <span className="font-bold text-orange-600 dark:text-orange-400 flex-shrink-0 min-w-[1.25rem]">
                                {numberedMatch[1]}
                            </span>
                            <div className="flex-1 min-w-0">{renderInlineParts(numberedMatch[2], `ni-${i}`)}</div>
                        </div>
                    );
                }

                // Indented sub-detail line (e.g. item description under a bullet)
                if (/^\s{2,}/.test(line)) {
                    return (
                        <p key={`sub-${i}`} className="pl-4 text-xs text-gray-600 dark:text-neutral-400">
                            {renderInlineParts(trimmed, `si-${i}`)}
                        </p>
                    );
                }

                return (
                    <p key={`p-${i}`} className="text-gray-800 dark:text-neutral-200">
                        {renderInlineParts(trimmed, `pi-${i}`)}
                    </p>
                );
            })}
        </div>
    );
}

export default function AiBubble() {
    const { branding = {} } = usePage().props;
    const iconSize = Number(branding.aiIconSizePx || 56);

    const [open, setOpen] = useState(false);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [messages, setMessages] = useState([]);

    const [dockEdge, setDockEdge] = useState('right');
    const [posY, setPosY] = useState(() =>
        typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 160) : 400
    );
    const [isDragging, setIsDragging] = useState(false);
    const [isSunk, setIsSunk] = useState(false);

    const btnRef = useRef(null);
    const scrollRef = useRef(null);
    const sinkTimerRef = useRef(null);

    const clampY = (y) => {
        if (typeof window === 'undefined') return y;
        const isMobile = window.innerWidth < 768;
        const minY = 72;
        const maxY = Math.max(minY, window.innerHeight - iconSize - (isMobile ? 84 : 16));
        return Math.min(Math.max(y, minY), maxY);
    };

    const getDockedX = (edge) => {
        if (typeof window === 'undefined') return 0;
        return edge === 'left'
            ? EDGE_MARGIN
            : Math.max(EDGE_MARGIN, window.innerWidth - iconSize - EDGE_MARGIN);
    };

    // Restore saved edge & Y position
    useEffect(() => {
        try {
            const raw = localStorage.getItem(POS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.edge === 'left' || parsed.edge === 'right') {
                    setDockEdge(parsed.edge);
                }
                if (typeof parsed.y === 'number') {
                    setPosY(clampY(parsed.y));
                }
            }
        } catch {
            // ignore
        }

        const onResize = () => setPosY((y) => clampY(y));
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [iconSize]);

    // 3-second idle auto-sink into nearest screen edge
    const scheduleSink = () => {
        clearTimeout(sinkTimerRef.current);
        if (open) return;
        sinkTimerRef.current = setTimeout(() => {
            setIsSunk(true);
        }, IDLE_SINK_MS);
    };

    useEffect(() => {
        if (open || isDragging) {
            clearTimeout(sinkTimerRef.current);
            setIsSunk(false);
            return;
        }
        scheduleSink();
        return () => clearTimeout(sinkTimerRef.current);
    }, [open, isDragging, dockEdge, posY]);

    // Auto-scroll chat messages
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, sending, open]);

    // Attach smooth mouse + non-passive touch listeners directly on the button
    useEffect(() => {
        const btn = btnRef.current;
        if (!btn || open) return;

        let active = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originLeft = 0;
        let originTop = 0;
        let curLeft = 0;
        let curTop = 0;

        const begin = (clientX, clientY) => {
            active = true;
            moved = false;
            clearTimeout(sinkTimerRef.current);
            setIsSunk(false);
            setIsDragging(true);

            const rect = btn.getBoundingClientRect();
            startX = clientX;
            startY = clientY;
            originLeft = rect.left;
            originTop = rect.top;
            curLeft = rect.left;
            curTop = rect.top;

            btn.style.transition = 'none';
            btn.style.transform = 'translateX(0%) scale(1.06)';
        };

        const move = (clientX, clientY) => {
            if (!active) return;
            const dx = clientX - startX;
            const dy = clientY - startY;

            if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
                moved = true;
            }

            const maxLeft = Math.max(0, window.innerWidth - iconSize);
            const maxTop = Math.max(64, window.innerHeight - iconSize);

            curLeft = Math.min(Math.max(0, originLeft + dx), maxLeft);
            curTop = Math.min(Math.max(64, originTop + dy), maxTop);

            btn.style.left = `${curLeft}px`;
            btn.style.top = `${curTop}px`;
        };

        const finish = () => {
            if (!active) return;
            active = false;
            setIsDragging(false);

            if (!moved) {
                setOpen(true);
                return;
            }

            const centerX = curLeft + iconSize / 2;
            const nextEdge = centerX < window.innerWidth / 2 ? 'left' : 'right';
            const nextTop = clampY(curTop);
            const nextLeft = getDockedX(nextEdge);

            btn.style.transition =
                'left 0.35s cubic-bezier(0.22, 1, 0.36, 1), top 0.35s cubic-bezier(0.22, 1, 0.36, 1), transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease';
            btn.style.left = `${nextLeft}px`;
            btn.style.top = `${nextTop}px`;
            btn.style.transform = 'translateX(0%) scale(1)';

            setDockEdge(nextEdge);
            setPosY(nextTop);

            try {
                localStorage.setItem(POS_STORAGE_KEY, JSON.stringify({ edge: nextEdge, y: nextTop }));
            } catch {
                // ignore
            }
        };

        const onMouseDown = (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            begin(e.clientX, e.clientY);

            const onMouseMove = (ev) => move(ev.clientX, ev.clientY);
            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                finish();
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        };

        const onTouchStart = (e) => {
            const t = e.touches[0];
            if (!t) return;
            begin(t.clientX, t.clientY);

            const onTouchMove = (ev) => {
                const touch = ev.touches[0];
                if (!touch) return;
                ev.preventDefault();
                move(touch.clientX, touch.clientY);
            };
            const onTouchEnd = () => {
                document.removeEventListener('touchmove', onTouchMove);
                document.removeEventListener('touchend', onTouchEnd);
                document.removeEventListener('touchcancel', onTouchEnd);
                finish();
            };

            document.addEventListener('touchmove', onTouchMove, { passive: false });
            document.addEventListener('touchend', onTouchEnd);
            document.addEventListener('touchcancel', onTouchEnd);
        };

        btn.addEventListener('mousedown', onMouseDown);
        btn.addEventListener('touchstart', onTouchStart, { passive: false });

        return () => {
            btn.removeEventListener('mousedown', onMouseDown);
            btn.removeEventListener('touchstart', onTouchStart);
        };
    }, [open, iconSize]);

    const sendMessage = async (preset) => {
        const text = (preset ?? input).trim();
        if (!text || sending) return;

        setSending(true);
        if (!preset) setInput('');

        const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
        setMessages((prev) => [...prev, { role: 'user', content: text }]);

        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
            const res = await fetch('/ai/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ message: text, history }),
            });
            const data = await res.json();

            if (res.status === 401 || res.status === 419) {
                setMessages((prev) => [
                    ...prev,
                    { role: 'assistant', content: 'You need to log in to use the AI Assistant.', error: true },
                ]);
            } else if (data.ok && data.reply) {
                setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
            } else {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'assistant',
                        content: data.message || 'Sorry, there was an error. Please try again.',
                        error: true,
                    },
                ]);
            }
        } catch {
            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: 'Network error. Please try again.', error: true },
            ]);
        } finally {
            setSending(false);
        }
    };

    const dockedX = getDockedX(dockEdge);
    const dockedY = clampY(posY);
    const sinkTranslate = isSunk && !isDragging ? (dockEdge === 'right' ? '58%' : '-58%') : '0%';

    const overlayUi = (
        <>
            {!open && (
                <button
                    ref={btnRef}
                    type="button"
                    onMouseEnter={() => {
                        setIsSunk(false);
                        clearTimeout(sinkTimerRef.current);
                    }}
                    onMouseLeave={scheduleSink}
                    aria-label="Open AI Assistant (drag to move)"
                    title="Click to open · Drag to move"
                    className="fixed z-[9990] rounded-full bg-gradient-to-br from-orange-500 to-orange-600 shadow-xl flex items-center justify-center text-white overflow-hidden select-none cursor-grab active:cursor-grabbing border-2 border-white/80 dark:border-dark-700"
                    style={{
                        zIndex: 2147482000,
                        left: `${dockedX}px`,
                        top: `${dockedY}px`,
                        width: `${iconSize}px`,
                        height: `${iconSize}px`,
                        touchAction: 'none',
                        opacity: isSunk && !isDragging ? 0.68 : 1,
                        transform: `translateX(${sinkTranslate})`,
                        transition: isDragging
                            ? 'none'
                            : 'left 0.35s cubic-bezier(0.22, 1, 0.36, 1), top 0.35s cubic-bezier(0.22, 1, 0.36, 1), transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease',
                    }}
                >
                    {branding.aiIconHtml ? (
                        <span
                            className="w-full h-full flex items-center justify-center pointer-events-none"
                            dangerouslySetInnerHTML={{ __html: branding.aiIconHtml }}
                        />
                    ) : (
                        <svg className="w-6 h-6 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                            />
                        </svg>
                    )}
                </button>
            )}

            {open && (
                <div
                    className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
                    style={{ zIndex: 2147483000 }}
                    onClick={() => setOpen(false)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-dark-700 flex flex-col overflow-hidden w-full"
                        style={{
                            maxWidth: '420px',
                            height: '540px',
                            maxHeight: 'calc(100vh - 3rem)',
                        }}
                    >
                    <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                            {branding.aiIconHtml ? (
                                <span
                                    className="w-full h-full flex items-center justify-center"
                                    dangerouslySetInnerHTML={{ __html: branding.aiIconHtml }}
                                />
                            ) : (
                                <span className="text-white font-bold text-sm">AI</span>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-bold text-white text-sm">Ai Assistant</p>
                            <p className="text-[11px] text-white/85 flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
                                Online
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="w-7 h-7 rounded-lg hover:bg-white/20 text-white flex items-center justify-center transition"
                            aria-label="Close"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 dark:bg-dark-850">
                        {messages.length === 0 && (
                            <div className="text-center py-4 space-y-3">
                                <h3 className="font-bold text-gray-900 dark:text-neutral-100">Hi! I&apos;m Dash</h3>
                                <p className="text-xs text-gray-500 dark:text-neutral-400">
                                    I can help you find restaurants, discover menu items, recommend food, and check your orders.
                                </p>
                                <div className="space-y-1.5 text-left pt-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                        Try asking
                                    </p>
                                    {[
                                        'What restaurants are open right now?',
                                        'How much is the delivery fee and what payment methods are accepted?',
                                        'What menu items do you have besides pizza?',
                                        'Show me my recent orders and status',
                                    ].map((q) => (
                                        <button
                                            key={q}
                                            type="button"
                                            onClick={() => sendMessage(q)}
                                            className="w-full text-left text-xs bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 hover:border-orange-400 rounded-xl px-3 py-2 text-gray-700 dark:text-neutral-200 transition"
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div
                                    className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl break-words shadow-sm ${
                                        m.role === 'user'
                                            ? 'bg-orange-600 text-white rounded-br-none text-sm whitespace-pre-wrap'
                                            : m.error
                                              ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-bl-none text-sm whitespace-pre-wrap'
                                              : 'bg-white dark:bg-dark-800 text-gray-800 dark:text-neutral-200 border border-gray-200 dark:border-dark-700 rounded-bl-none'
                                    }`}
                                >
                                    {m.role === 'assistant' && !m.error ? (
                                        <FormattedAiMessage content={m.content} />
                                    ) : (
                                        m.content
                                    )}
                                </div>
                            </div>
                        ))}

                        {sending && (
                            <div className="flex justify-start">
                                <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-2xl rounded-bl-none px-3.5 py-2 text-xs text-gray-500">
                                    Thinking...
                                </div>
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            sendMessage();
                        }}
                        className="p-3 border-t border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 flex gap-2"
                    >
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Type your message..."
                            maxLength={500}
                            className="flex-1 border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-full px-4 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || sending}
                            className="bg-orange-600 text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-orange-700 disabled:opacity-40 transition flex-shrink-0"
                            aria-label="Send"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                            </svg>
                        </button>
                    </form>
                    </div>
                </div>
            )}
        </>
    );

    if (typeof document !== 'undefined') {
        return createPortal(overlayUi, document.body);
    }

    return overlayUi;
}
