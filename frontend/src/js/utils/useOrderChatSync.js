import { useCallback, useEffect, useRef } from 'react';
import { useVisibilityPolling } from './polling';

function mapChatMessages(rawMessages, currentUserId) {
    return (rawMessages || []).map((m) => ({
        ...m,
        status:
            m.sender_id === currentUserId
                ? m.read_at
                    ? 'seen'
                    : m.delivered_at
                      ? 'delivered'
                      : 'sent'
                : 'received',
    }));
}

function messagesSnapshotKey(list) {
    return list.map((m) => `${m.id}:${m.status}:${m.read_at || ''}`).join('|');
}

export function useOrderChatSync({
    orderId,
    userId,
    apiBase,
    csrf,
    setMessages,
    setLoading,
    setTypingName,
    scrollToBottom,
    canPoll = true,
}) {
    const lastSnapshotRef = useRef('');
    const typingClearRef = useRef(null); // ⬅️ IDINAGDAG

    const markAsRead = useCallback(async () => {
        try {
            await fetch(`${apiBase}/orders/${orderId}/chat/mark-read`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
            });
        } catch {
            // silent
        }
    }, [apiBase, orderId, csrf]);

    const fetchMessages = useCallback(
        async (isInitial = false) => {
            try {
                const res = await fetch(`${apiBase}/orders/${orderId}/chat`, {
                    headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                });
                if (!res.ok) return;
                const data = await res.json();
                const mapped = mapChatMessages(data.messages, userId);

                setMessages((prev) => {
                    const pendingTemp = prev.filter((m) => String(m.id).startsWith('temp-'));
                    const nextList = [...mapped, ...pendingTemp];
                    const nextKey = messagesSnapshotKey(nextList);

                    if (nextKey === lastSnapshotRef.current) {
                        return prev;
                    }

                    const prevMaxId = prev.reduce((max, m) => (Number(m.id) > max ? Number(m.id) : max), 0);
                    const hasNewIncoming = mapped.some(
                        (m) => m.sender_id !== userId && Number(m.id) > prevMaxId
                    );

                    lastSnapshotRef.current = nextKey;
                    if (isInitial || hasNewIncoming) {
                        scrollToBottom();
                    }
                    return nextList;
                });
            } catch {
                // silent
            } finally {
                if (isInitial) setLoading(false);
            }
        },
        [apiBase, orderId, userId, csrf, setMessages, setLoading, scrollToBottom]
    );

    useEffect(() => {
        lastSnapshotRef.current = '';
        fetchMessages(true);

        let channel = null;
        if (window.Echo) {
            window.Echo.leave(`order.${orderId}.chat`);
            channel = window.Echo.private(`order.${orderId}.chat`);
            channel
                .listen('.message.sent', (e) => {
                    if (e.sender_id === userId) return;
                    setMessages((prev) => {
                        if (prev.some((m) => m.id === e.id)) return prev;
                        return [...prev, { ...e, status: 'received' }];
                    });
                    markAsRead();
                    scrollToBottom();
                })
                .listen('.user.typing', (e) => {
                    if (e.user_id === userId) return;

                    // Clear existing timeout
                    if (typingClearRef.current) {
                        clearTimeout(typingClearRef.current);
                        typingClearRef.current = null;
                    }

                    if (e.is_typing) {
                        setTypingName(e.user_name);
                        // Safety net: auto-clear after 4 seconds
                        typingClearRef.current = setTimeout(() => {
                            setTypingName('');
                            typingClearRef.current = null;
                        }, 4000);
                    } else {
                        setTypingName('');
                    }
                })
                .listen('.messages.read', (e) => {
                    if (e.reader_id === userId) return;
                    setMessages((prev) =>
                        prev.map((m) =>
                            e.message_ids.includes(m.id) && m.sender_id === userId
                                ? { ...m, status: 'seen', read_at: e.read_at }
                                : m
                        )
                    );
                });
        }

        return () => {
            if (typingClearRef.current) {
                clearTimeout(typingClearRef.current);
                typingClearRef.current = null;
            }
            if (window.Echo) {
                window.Echo.leave(`order.${orderId}.chat`);
            }
        };
    }, [orderId, userId, fetchMessages, markAsRead, scrollToBottom, setMessages, setTypingName]);

    useVisibilityPolling(() => fetchMessages(false), 3000, canPoll);
}