"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Conversation } from "@/lib/types";
import { IconButton } from "@/components/ui/IconButton";
import { Tooltip, TooltipProvider } from "@/components/ui/Tooltip";

export function Sidebar({
  conversations,
  activeId,
  onSelectConv,
  onRenameConv,
  onSearchConversations,
  onNewChat,
  onDeleteConv,
  onCollapse,
}: {
  conversations: Conversation[];
  activeId: string | null;
  onSelectConv: (id: string) => void;
  onRenameConv: (id: string, title: string) => Promise<void> | void;
  onSearchConversations: (query?: string) => Promise<void> | void;
  onNewChat: () => void;
  onDeleteConv: (id: string) => void;
  onCollapse: () => void;
}) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [savingRename, setSavingRename] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      onSearchConversations(query);
    }, query.trim() ? 180 : 0);
    return () => window.clearTimeout(handle);
  }, [query, onSearchConversations]);

  useEffect(() => {
    if (!editingId) return;
    const current = conversations.find(c => c.id === editingId);
    if (!current) {
      setEditingId(null);
      setDraftTitle("");
    }
  }, [conversations, editingId]);

  const filtered = useMemo(() => conversations, [conversations]);

  async function submitRename() {
    if (!editingId || !draftTitle.trim()) return;
    setSavingRename(true);
    try {
      await onRenameConv(editingId, draftTitle);
      setEditingId(null);
      setDraftTitle("");
    } finally {
      setSavingRename(false);
    }
  }

  return (
    <TooltipProvider>
      <aside
        className="glass flex flex-col h-full w-full overflow-hidden"
        style={{ borderRadius: "var(--r-lg)" }}
      >
        <div className="px-4 pt-4 pb-3 flex items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div
              className="w-8 h-8 grid place-items-center rounded-xl flex-shrink-0"
              style={{
                background: "var(--text)",
                color: "var(--bg-base)",
                boxShadow: "0 2px 10px -2px rgba(0,0,0,0.25)",
              }}
            >
              <Sparkles size={14} strokeWidth={2.2} />
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className="font-display text-[18px] font-semibold tracking-[-0.02em] leading-none truncate"
                style={{ color: "var(--text)" }}
              >
                NVIDIA Chat
              </span>
              <span
                className="mono text-[9.5px] mt-1 tracking-[0.18em] uppercase opacity-70"
                style={{ color: "var(--text-mute)" }}
              >
                local history · nim
              </span>
            </div>
          </div>
          <IconButton
            size="sm"
            tooltip="Collapse"
            label="Collapse sidebar"
            onClick={onCollapse}
            icon={<PanelLeftClose size={14} />}
          />
        </div>

        <div className="px-3 mt-1">
          <button
            type="button"
            onClick={onNewChat}
            className="w-full flex items-center gap-2.5 px-3 py-[11px] rounded-[14px] text-[13px] font-medium cursor-pointer nv-ring nv-press transition-all"
            style={{
              background: "var(--text)",
              color: "var(--bg-base)",
              border: "1px solid transparent",
              boxShadow: "0 6px 20px -8px rgba(0,0,0,0.35)",
            }}
          >
            <Plus size={14} strokeWidth={2.2} />
            <span>New conversation</span>
          </button>
        </div>

        <div className="px-3 mt-3 mb-2">
          <div
            className="relative rounded-[12px] transition-all"
            style={{
              background: "var(--glass-soft)",
              border: "1px solid var(--hairline)",
            }}
          >
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--text-mute)" }}
            />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search titles and messages"
              className="w-full bg-transparent border-none outline-none pl-9 pr-3 py-[9px] text-[12.5px]"
              style={{ color: "var(--text)", fontFamily: "inherit" }}
            />
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 w-full min-w-0 px-2 pb-2"
          style={{ maxWidth: "100%" }}
        >
          <div
            className="px-2 pt-3 pb-1.5 mono text-[9.5px] tracking-[0.18em] uppercase font-semibold"
            style={{ color: "var(--text-mute)" }}
          >
            Sessions · {filtered.length}
          </div>

          {filtered.length === 0 && (
            <div
              className="mx-2 my-3 px-3 py-6 text-center rounded-[14px] text-[12px]"
              style={{
                color: "var(--text-mute)",
                background: "var(--glass-soft)",
                border: "1px dashed var(--hairline)",
              }}
            >
              {query ? "Nothing matches yet." : "Your first session will appear here."}
            </div>
          )}

          <AnimatePresence initial={false}>
            {filtered.map(c => {
              const active = c.id === activeId;
              const isEditing = editingId === c.id;
              return (
                <motion.div
                  key={c.id}
                  layout="position"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.14 } }}
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  onClick={() => !isEditing && onSelectConv(c.id)}
                  className="group relative flex items-center gap-2 pl-2.5 pr-1.5 py-[10px] my-[2px] rounded-[12px] cursor-pointer text-[13px] w-full min-w-0 overflow-hidden"
                  style={{
                    background: active ? "var(--glass-strong)" : "transparent",
                    color: "var(--text)",
                    border: active ? "1px solid var(--hairline)" : "1px solid transparent",
                    boxShadow: active ? "var(--shadow-inset)" : "none",
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0 transition-all"
                    style={{
                      background: active ? "var(--accent)" : "var(--text-mute)",
                      opacity: active ? 1 : 0.4,
                      boxShadow: active ? "0 0 10px var(--accent-glow)" : "none",
                    }}
                  />

                  {isEditing ? (
                    <input
                      autoFocus
                      value={draftTitle}
                      onChange={e => setDraftTitle(e.target.value)}
                      onClick={e => e.stopPropagation()}
                      onKeyDown={async e => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          await submitRename();
                        }
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setDraftTitle("");
                        }
                      }}
                      className="flex-1 min-w-0 bg-transparent border-none outline-none text-[13px]"
                      style={{ color: "var(--text)" }}
                    />
                  ) : (
                    <span
                      className="flex-1 min-w-0 truncate"
                      style={{
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.title}
                    </span>
                  )}

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {isEditing ? (
                      <>
                        <Tooltip label="Save">
                          <button
                            type="button"
                            onClick={async e => {
                              e.stopPropagation();
                              await submitRename();
                            }}
                            disabled={savingRename || !draftTitle.trim()}
                            className="flex-shrink-0 w-6 h-6 grid place-items-center rounded-md transition-opacity cursor-pointer"
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--accent)",
                              opacity: savingRename ? 0.5 : 1,
                            }}
                            aria-label="Save conversation title"
                          >
                            <Check size={12} />
                          </button>
                        </Tooltip>
                        <Tooltip label="Cancel">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setEditingId(null);
                              setDraftTitle("");
                            }}
                            className="flex-shrink-0 w-6 h-6 grid place-items-center rounded-md transition-opacity cursor-pointer"
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--text-mute)",
                            }}
                            aria-label="Cancel rename"
                          >
                            <X size={12} />
                          </button>
                        </Tooltip>
                      </>
                    ) : (
                      <>
                        <Tooltip label="Rename">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setEditingId(c.id);
                              setDraftTitle(c.title);
                            }}
                            className="flex-shrink-0 w-6 h-6 grid place-items-center opacity-0 group-hover:opacity-100 rounded-md transition-opacity cursor-pointer"
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--text-mute)",
                            }}
                            aria-label="Rename conversation"
                          >
                            <Pencil size={12} />
                          </button>
                        </Tooltip>
                        <Tooltip label="Delete">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onDeleteConv(c.id);
                            }}
                            className="flex-shrink-0 w-6 h-6 grid place-items-center opacity-0 group-hover:opacity-100 rounded-md transition-opacity cursor-pointer"
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--text-mute)",
                            }}
                            aria-label="Delete conversation"
                          >
                            <Trash2 size={12} />
                          </button>
                        </Tooltip>
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <div
          className="px-3 py-3"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <a
            href="/settings"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] text-[12.5px] transition-all cursor-pointer"
            style={{
              color: "var(--text-dim)",
              background: "transparent",
            }}
          >
            <Settings size={13} />
            <span>Model settings</span>
          </a>
        </div>
      </aside>
    </TooltipProvider>
  );
}
