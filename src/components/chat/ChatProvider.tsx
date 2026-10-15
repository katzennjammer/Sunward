"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { usePrefs } from "@/components/PrefsProvider";
import { fetchConversations, startConversation, type Conv } from "@/lib/chat";
import { ChatDock } from "./ChatDock";

/** Someone you can chat with (enough to draw the window before the list loads). */
export type ChatPerson = { id: string; name: string; role?: string | null; country?: string | null };
export type ChatWindow = { id: number; person: ChatPerson; minimized: boolean };

type Chat = {
  /** The signed-in person's chats (null until loaded, or if messages aren't set up). */
  convs: Conv[] | null;
  /** Chats with unread messages, and message requests waiting. */
  unread: number;
  requests: number;
  windows: ChatWindow[];
  refresh: () => Promise<void>;
  /** Opens a chat: a small window on wide screens, the Messages page on phones. */
  openChat: (id: number, person: ChatPerson) => void;
  /** Finds or starts the chat with someone, then opens it. Returns an error to show, if any. */
  startChatWith: (person: ChatPerson) => Promise<string | null>;
  closeChat: (id: number) => void;
  toggleMinimize: (id: number) => void;
  /** Update one chat in the list right away (accept, block, a sent message). */
  patchConv: (id: number, patch: Partial<Conv>) => void;
  /** Live updates are on: changes arrive the moment they happen, so less checking is needed. */
  live: boolean;
  /** Goes up each time a chat gets a new or removed message, so an open chat reloads. */
  pulse: Record<number, number>;
};

const ChatContext = createContext<Chat | null>(null);

const POLL_MS = 30_000;
/** With live updates on, the list is only checked now and then, in case one was missed. */
const LIVE_POLL_MS = 120_000;
/** Phones get the full Messages page instead of pop-up windows. */
const isPhone = () => window.matchMedia("(max-width: 639.98px)").matches;
/** How many windows fit side by side next to the chat heads. */
const maxOpen = () => Math.max(1, Math.min(3, Math.floor((window.innerWidth - 96) / 348)));

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = usePrefs();
  const router = useRouter();
  const pathname = usePathname();
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [windows, setWindows] = useState<ChatWindow[]>([]);
  const [live, setLive] = useState(false);
  const [pulse, setPulse] = useState<Record<number, number>>({});
  const userId = user?.id ?? null;

  const refresh = useCallback(async () => {
    if (!userId) return;
    const list = await fetchConversations();
    setConvs(list);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- signed out: forget the last person's chats
      setConvs(null);
      setWindows([]);
      return;
    }
    void refresh();
    const tick = () => document.visibilityState === "visible" && void refresh();
    const t = setInterval(tick, live ? LIVE_POLL_MS : POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [userId, refresh, live]);

  // Live updates: the database sends a note to "user:<your id>" when one of your chats changes.
  // If that isn't set up (the live chat migration hasn't been run), the checks above carry on.
  useEffect(() => {
    const supabase = getSupabase();
    if (!userId || !supabase) return;
    const channel = supabase
      .channel(`user:${userId}`, { config: { private: true } })
      .on("broadcast", { event: "message" }, ({ payload }) => {
        const id = Number((payload as { conversation_id?: number }).conversation_id);
        if (id) setPulse((p) => ({ ...p, [id]: (p[id] ?? 0) + 1 }));
        void refresh();
      })
      .on("broadcast", { event: "state" }, () => void refresh())
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      setLive(false);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const openChat = useCallback(
    (id: number, person: ChatPerson) => {
      if (isPhone() || pathname === "/messages") {
        router.push(`/messages?c=${id}`);
        return;
      }
      setWindows((ws) => {
        const rest = ws.filter((w) => w.id !== id);
        const open = [{ id, person, minimized: false }, ...rest];
        // Too many open side by side: the oldest ones fold into chat heads.
        let shown = 0;
        const limit = maxOpen();
        return open.map((w) => (!w.minimized && ++shown > limit ? { ...w, minimized: true } : w));
      });
    },
    [pathname, router],
  );

  const startChatWith = useCallback(
    async (person: ChatPerson) => {
      const r = await startConversation(person.id);
      if ("error" in r) return r.error;
      openChat(r.id, person);
      void refresh();
      return null;
    },
    [openChat, refresh],
  );

  const value = useMemo<Chat>(() => {
    const list = convs ?? [];
    return {
      convs,
      unread: list.filter((c) => c.unread > 0 && !c.is_request).length,
      requests: list.filter((c) => c.is_request && !c.blocked).length,
      windows,
      refresh,
      openChat,
      startChatWith,
      closeChat: (id) => setWindows((ws) => ws.filter((w) => w.id !== id)),
      toggleMinimize: (id) =>
        setWindows((ws) => {
          const w = ws.find((x) => x.id === id);
          if (!w) return ws;
          if (!w.minimized) return ws.map((x) => (x.id === id ? { ...x, minimized: true } : x));
          // Bringing one back: it goes first, and the oldest open one folds if there's no room.
          const rest = ws.filter((x) => x.id !== id);
          let shown = 0;
          const limit = maxOpen();
          return [{ ...w, minimized: false }, ...rest].map((x) => (!x.minimized && ++shown > limit ? { ...x, minimized: true } : x));
        }),
      patchConv: (id, patch) => setConvs((cs) => cs && cs.map((c) => (c.id === id ? { ...c, ...patch } : c))),
      live,
      pulse,
    };
  }, [convs, windows, refresh, openChat, startChatWith, live, pulse]);

  return (
    <ChatContext.Provider value={value}>
      {children}
      {user && pathname !== "/messages" && <ChatDock />}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const c = useContext(ChatContext);
  if (!c) throw new Error("useChat outside ChatProvider");
  return c;
}
