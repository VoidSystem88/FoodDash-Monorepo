import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { BackPillLink } from '../../Components/NavArrow';
import { useOrderChatSync } from '../../utils/useOrderChatSync';

const QUICK_EMOJIS = ['😀','😁','😂','😊','😍','🤔','👍','🙏','❤️','🔥','🍔','🍕','🛵','📍','✅'];

export default function Chat({ currentOrder }) {
    const { auth = {} } = usePage().props;
    const user = auth.user;

    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [typingName, setTypingName] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);

    const scrollRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const isTypingSentRef = useRef(false);
    const textareaRef = useRef(null); // ⬅️ Idinagdag

    const canSend = ['rider_assigned', 'picked_up', 'out_for_delivery'].includes(currentOrder.status);
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';

    const scrollToBottom = useCallback(() => {
        requestAnimationFrame(() => {
            if (scrollRef.current) {
                scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
            }
        });
    }, []);

    // ⬇️ AUTO-RESIZE LOGIC
    const adjustTextareaHeight = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        const newHeight = Math.min(el.scrollHeight, 128);
        el.style.height = newHeight + 'px';
        el.style.overflowY = el.scrollHeight > 128 ? 'auto' : 'hidden';
    }, []);

    useEffect(() => {
        adjustTextareaHeight();
    }, [newMessage, adjustTextareaHeight]);

    useOrderChatSync({
        orderId: currentOrder.id,
        userId: user.id,
        apiBase: '/rider',
        csrf,
        setMessages,
        setLoading,
        setTypingName,
        scrollToBottom,
        canPoll: canSend,
    });

    useEffect(() => {
        return () => {
            clearTimeout(typingTimeoutRef.current);
        };
    }, [currentOrder.id]);

    const sendTyping = (isTyping) => {
        fetch(`/rider/orders/${currentOrder.id}/chat/typing`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            body: JSON.stringify({ is_typing: isTyping }),
        }).catch(() => {});
    };

    const handleInput = (val) => {
        setNewMessage(val);

        if (val.trim()) {
            sendTyping(true);
            isTypingSentRef.current = true;
        }

        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            if (isTypingSentRef.current) {
                sendTyping(false);
                isTypingSentRef.current = false;
            }
        }, 2000);
    };

    const sendMessage = async (e) => {
        e?.preventDefault();
        if (!newMessage.trim() || sending) return;

        const body = newMessage.trim();
        setNewMessage('');
        setSending(true);
        if (isTypingSentRef.current) {
            sendTyping(false);
            isTypingSentRef.current = false;
        }

        const tempId = `temp-${Date.now()}`;
        setMessages((prev) => [
            ...prev,
            {
                id: tempId,
                sender_id: user.id,
                sender_name: user.name,
                sender_avatar_url: user.avatar_url,
                sender_initials: user.initials,
                sender_avatar_color: user.avatar_color,
                body,
                created_at_human: 'just now',
                status: 'sent',
            },
        ]);
        scrollToBottom();

        try {
            const res = await fetch(`/rider/orders/${currentOrder.id}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({ body }),
            });
            const data = await res.json();
            setMessages((prev) =>
                prev.map((m) => (m.id === tempId ? { ...data.message, status: 'delivered' } : m))
            );
        } catch {
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setNewMessage(body);
        } finally {
            setSending(false);
        }
    };

    const lastMessage = messages[messages.length - 1];
    const lastMessageIsMine = lastMessage && lastMessage.sender_id === user.id;

    return (
        <AppLayout title={`Chat — Order #${currentOrder.id}`}>
            <div className="max-w-3xl mx-auto flex flex-col" style={{ height: 'calc(95vh - 10rem)' }}>
                <div className="mb-3 flex-shrink-0">
                    <BackPillLink href="/rider/chat" label="Chats" />
                </div>

                <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-lg border border-gray-200 dark:border-dark-700 overflow-hidden flex flex-col flex-1 min-h-0">
                    <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-4 flex items-center gap-3 flex-shrink-0">
                        {currentOrder.customer_avatar_url ? (
                            <img
                                src={currentOrder.customer_avatar_url}
                                alt={currentOrder.customer_name}
                                className="w-11 h-11 rounded-full object-cover border-2 border-white/30"
                            />
                        ) : (
                            <div
                                className={`w-11 h-11 rounded-full ${currentOrder.customer_avatar_color} flex items-center justify-center text-white text-sm font-bold border-2 border-white/30`}
                            >
                                {currentOrder.customer_initials}
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="font-bold text-white truncate">{currentOrder.customer_name}</p>
                            <p className="text-xs text-white/80 line-clamp-1">{currentOrder.delivery_address}</p>
                        </div>
                        <span className="text-[10px] bg-white/20 text-white px-2.5 py-1 rounded-full font-bold uppercase tracking-wide">
                            {canSend ? 'Active' : currentOrder.status}
                        </span>
                    </div>

                    {/* ⬇️ Ayos na spacing dito (px-4 pt-4 pb-2 space-y-3) */}
                    <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-2 space-y-3 bg-gray-50 dark:bg-dark-850">
                        {loading ? (
                            <p className="text-center text-sm text-gray-500 py-4">Loading messages...</p>
                        ) : messages.length === 0 ? (
                            <p className="text-center text-sm text-gray-500 py-12">No messages yet</p>
                        ) : (
                            messages.map((msg) => {
                                const mine = msg.sender_id === user.id;
                                return (
                                    <div
                                        key={msg.id}
                                        className={`flex gap-2 items-end ${mine ? 'justify-end' : 'justify-start'}`}
                                    >
                                        {!mine && (
                                            <div className="w-8 h-8 rounded-full bg-gray-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                                {msg.sender_initials || '?'}
                                            </div>
                                        )}
                                        <div className={`flex flex-col max-w-[75%] ${mine ? 'items-end' : 'items-start'} mb-1`}>
                                            <div
                                                className={`px-3 py-2 rounded-2xl shadow-sm text-sm whitespace-pre-wrap break-words ${
                                                    mine
                                                        ? 'bg-orange-600 text-white rounded-br-none'
                                                        : 'bg-white dark:bg-dark-800 text-gray-900 dark:text-neutral-100 border border-gray-200 dark:border-dark-700 rounded-bl-none'
                                                }`}
                                            >
                                                {msg.body}
                                            </div>
                                            <span className="text-[10px] text-gray-400 mt-1 px-1 leading-tight">
                                                {msg.created_at_human}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        {typingName && (
                            <div className="flex justify-start">
                                <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 px-3 py-2 rounded-2xl text-xs text-gray-500">
                                    {typingName} is typing...
                                </div>
                            </div>
                        )}

                        {/* ⬇️ Ayos na spacing dito (mt-1 mb-2) */}
                        {!typingName && lastMessageIsMine && (
                            <div className="flex justify-end pr-1 mt-1 mb-2 text-[10px] text-gray-400">
                                {lastMessage.status === 'sent'
                                    ? 'Sending...'
                                    : lastMessage.status === 'seen'
                                      ? 'Seen'
                                      : 'Delivered'}
                            </div>
                        )}
                    </div>

                    <div className="border-t border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800 flex-shrink-0">
                        {canSend ? (
                            <>
                                {showEmojiPicker && (
                                    <div className="border-b border-gray-200 dark:border-dark-700 p-2.5 flex flex-wrap gap-1 bg-gray-50 dark:bg-dark-850">
                                        {QUICK_EMOJIS.map((em) => (
                                            <button
                                                key={em}
                                                type="button"
                                                onClick={() => setNewMessage((m) => m + em)}
                                                className="text-xl w-9 h-9 rounded-lg hover:bg-white dark:hover:bg-dark-800"
                                            >
                                                {em}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <form onSubmit={sendMessage} className="p-3 flex gap-2 items-end">
                                    <button
                                        type="button"
                                        onClick={() => setShowEmojiPicker((v) => !v)}
                                        className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-850 flex-shrink-0"
                                        title="Emojis"
                                    >
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </button>
                                    {/* ⬇️ TEXTAREA NA ITO */}
                                    <textarea
                                        ref={textareaRef}
                                        value={newMessage}
                                        onChange={(e) => handleInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                sendMessage(e);
                                            }
                                        }}
                                        placeholder="Type a message..."
                                        maxLength={1000}
                                        rows={1}
                                        className="flex-1 border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-2xl px-4 py-2 text-sm resize-none max-h-32 min-h-[2.5rem]"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newMessage.trim() || sending}
                                        className="bg-orange-600 text-white w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-40 flex-shrink-0"
                                        aria-label="Send"
                                    >
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                        </svg>
                                    </button>
                                </form>
                            </>
                        ) : (
                            <div className="p-3 text-center text-xs text-gray-500">
                                This order is {currentOrder.status}. Chat is read-only.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}