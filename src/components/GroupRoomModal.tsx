import React, { useState, useEffect, useRef } from 'react';
import { NearbyGroup, UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import {
  GroupChatMessage,
  sendGroupMessageFirestore,
  subscribeToGroupMessages,
} from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { ArrowRight, MapPin, Send, Users } from 'lucide-react';

interface GroupRoomModalProps {
  group: NearbyGroup | null;
  currentUser: UserProfile;
  isFirebaseMode: boolean;
  demoMessages: GroupChatMessage[];
  onClose: () => void;
  onJoinGroup: (group: NearbyGroup) => Promise<void> | void;
  onSendDemoMessage: (groupId: string, text: string) => void;
  onSelectUserById?: (userId: string) => void;
}

export const GroupRoomModal: React.FC<GroupRoomModalProps> = ({
  group,
  currentUser,
  isFirebaseMode,
  demoMessages,
  onClose,
  onJoinGroup,
  onSendDemoMessage,
  onSelectUserById,
}) => {
  const [firestoreMessages, setFirestoreMessages] = useState<GroupChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [joining, setJoining] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useRegisterBackHandler(Boolean(group), onClose, 55);

  const isMember = Boolean(
    group && (group.joined || group.creatorId === currentUser.id)
  );
  const isCreator = Boolean(group && group.creatorId === currentUser.id);
  const messages = isFirebaseMode ? firestoreMessages : demoMessages;

  useEffect(() => {
    if (!group || !isFirebaseMode || !isMember) {
      setFirestoreMessages([]);
      return;
    }
    const unsub = subscribeToGroupMessages(group.id, setFirestoreMessages);
    return () => unsub();
  }, [group?.id, isFirebaseMode, isMember]);

  useEffect(() => {
    if (!group) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [group?.id, messages.length]);

  if (!group) return null;

  const handleJoinClick = async () => {
    if (joining || isMember) return;
    setJoining(true);
    try {
      await onJoinGroup(group);
    } finally {
      setJoining(false);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = messageInput.trim();
    if (!clean || !isMember || sending) return;
    setMessageInput('');
    if (!isFirebaseMode) {
      onSendDemoMessage(group.id, clean);
      return;
    }
    setSending(true);
    try {
      await sendGroupMessageFirestore(group.id, currentUser, clean);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto shadow-2xl"
    >
      {/* Pink Group Top Bar (#FF6B8B) */}
      <header className="bg-[#FF6B8B] text-white pt-safe shadow-sm shrink-0">
        <div className="h-[56px] px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20 shrink-0 transition-colors"
              aria-label="العودة للمجموعات"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <AvatarWithFrame src={group.avatar} name={group.name} size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-bold text-sm truncate">{group.name}</h2>
                {isCreator && (
                  <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-bold shrink-0">
                    المنشئ
                  </span>
                )}
              </div>
              <div className="text-[11px] text-white/90 flex items-center gap-1 tabular-nums">
                <Users className="w-3 h-3 shrink-0" />
                <span>
                  {group.memberCount}/{group.maxMembers} عضو
                </span>
              </div>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-extrabold tabular-nums shrink-0 flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            {group.memberCount}/{group.maxMembers}
          </span>
        </div>
      </header>

      {/* Group Details Card */}
      <div className="bg-white dark:bg-[#1E1E1E] border-b border-neutral-100 dark:border-neutral-800 px-4 py-3 shrink-0">
        <p className="text-xs text-neutral-700 dark:text-neutral-200 leading-relaxed">
          {group.description || 'مجموعة تفاعلية للتعارف وتبادل الآراء.'}
        </p>
        {group.regionHeader && (
          <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
            <MapPin className="w-3 h-3 text-[#FF6B8B]" />
            <span>{group.regionHeader}</span>
          </div>
        )}
      </div>

      {/* Group Chat Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {!isMember ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="w-14 h-14 rounded-2xl bg-[#FF6B8B]/10 text-[#FF6B8B] flex items-center justify-center mb-3">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
              {group.name}
            </h3>
            <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 max-w-[260px] leading-relaxed">
              انضم إلى المجموعة للمشاركة في الدردشة الجماعية والتواصل مع الأعضاء (
              {group.memberCount}/{group.maxMembers}).
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="w-12 h-12 rounded-2xl bg-[#FF6B8B]/10 text-[#FF6B8B] flex items-center justify-center mb-3">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-neutral-600 dark:text-neutral-300 max-w-[250px] leading-relaxed">
              مرحباً بكم في مجموعة «{group.name}»! ابدأ المحادثة بإرسال أول رسالة للأعضاء.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUser.id;
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${
                  isMine ? 'justify-start' : 'justify-end'
                }`}
              >
                {!isMine && (
                  <button
                    type="button"
                    onClick={() => onSelectUserById?.(msg.senderId)}
                    className="shrink-0 rounded-full focus:outline-none"
                    aria-label={`عرض ملف ${msg.senderName}`}
                  >
                    <AvatarWithFrame
                      src={msg.senderAvatar}
                      name={msg.senderName}
                      size="xs"
                    />
                  </button>
                )}

                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 shadow-xs ${
                    isMine
                      ? 'bg-[#FF6B8B] text-white rounded-br-xs'
                      : 'bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-white border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                  }`}
                >
                  {!isMine && (
                    <div className="text-[10px] font-extrabold text-[#FF6B8B] mb-0.5">
                      {msg.senderName}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                  <div
                    className={`text-[10px] mt-1 tabular-nums ${
                      isMine ? 'text-white/80 text-left' : 'text-neutral-400 text-right'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Bar: Chat Input for members OR Join button for non-members */}
      <div className="bg-white dark:bg-[#1E1E1E] border-t border-neutral-100 dark:border-neutral-800 px-3 py-2.5 pb-safe shrink-0">
        {isMember ? (
          <form onSubmit={(e) => void handleSendSubmit(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="اكتب رسالة للمجموعة..."
              maxLength={500}
              className="flex-1 px-3.5 py-2.5 rounded-2xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FF6B8B]/30"
            />
            <button
              type="submit"
              disabled={!messageInput.trim() || sending}
              className="w-10 h-10 rounded-full bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors"
              aria-label="إرسال رسالة"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={joining || group.memberCount >= group.maxMembers}
            onClick={() => void handleJoinClick()}
            className="w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-50 text-white text-xs font-extrabold transition-colors"
          >
            {group.memberCount >= group.maxMembers
              ? 'المجموعة ممتلئة'
              : joining
              ? 'جاري الانضمام...'
              : 'انضمام إلى المجموعة'}
          </button>
        )}
      </div>
    </div>
  );
};
