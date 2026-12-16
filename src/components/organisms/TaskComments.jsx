import React, { useState, useEffect, useRef, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  MessageSquare,
  RotateCcw,
  Trash2,
  ArrowDown,
  Clock,
  AlertCircle,
  Check,
  Users,
  X,
  ChevronDown,
  Search,
} from 'lucide-react';
import CommentService from '../../api/commentApi';
import TeamService from '../../api/teamApi';
import { useAuth } from '../../context/AuthContext';
import socketService from '../../services/socketService';
import notify from '../../services/toastService';
import { formatTime } from '../../utils/formatTime';

const GROUP_WINDOW_MS = 3 * 60 * 1000;

const SENDER_COLORS = [
  'text-primary',
  'text-secondary',
  'text-status-success',
  'text-status-warning',
  'text-sky-500',
  'text-rose-500',
];

const getSenderColor = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
};

const formatDateLabel = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}),
  });
};

const renderContentWithMentions = (content, members) => {
  if (!content || typeof content !== 'string') return content;
  const knownNames = (members || [])
    .map((m) => m.name)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const escapedNames = knownNames.map((n) =>
    n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  const mentionPattern =
    escapedNames.length > 0
      ? new RegExp(`(@(?:${escapedNames.join('|')})\\b|@[\\w.-]+)`, 'gi')
      : /(@[\w.-]+)/g;

  const parts = content.split(mentionPattern);
  return parts.map((part, idx) => {
    if (part && part.startsWith('@') && part.length > 1) {
      return (
        <span key={idx} className="font-semibold text-primary">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const formatBubbleContent = (content, selectedRecipientName) => {
  if (!content || typeof content !== 'string') return content;
  const trimmed = content.trim();
  if (!selectedRecipientName) return trimmed;

  const escaped = selectedRecipientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = trimmed
    .replace(new RegExp(`^@${escaped}(?:\\s+|$)`, 'i'), '')
    .trim();
  return stripped || trimmed;
};

const ChatAvatar = ({ member, isOwn = false, size = 'md' }) => {
  const dims = size === 'sm' ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-[11px]';
  const name = member?.name || (isOwn ? 'You' : 'Member');
  return (
    <span
      title={name}
      className={`${dims} rounded-full flex items-center justify-center font-semibold shrink-0 overflow-hidden border ${
        isOwn
          ? 'bg-primary/15 border-primary/30 text-primary'
          : 'bg-background-elevated border-border-subtle text-text-subtle'
      }`}
    >
      {member?.profilePicture ? (
        <img
          src={member.profilePicture}
          alt={name}
          className="w-full h-full object-cover"
        />
      ) : (
        name[0]?.toUpperCase() || 'U'
      )}
    </span>
  );
};

const TaskComments = ({ taskId }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const currentUserId = user?._id || user?.id || null;

  const [newComment, setNewComment] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [showRecipientMenu, setShowRecipientMenu] = useState(false);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  const feedRef = useRef(null);
  const textareaRef = useRef(null);
  const recipientMenuRef = useRef(null);
  const recipientSearchRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const initialScrollDoneRef = useRef(false);

  useEffect(() => {
    if (!showRecipientMenu) {
      setRecipientQuery('');
      return;
    }
    const focusTimer = setTimeout(() => {
      recipientSearchRef.current?.focus();
    }, 0);
    const handleOutsideClick = (e) => {
      if (
        recipientMenuRef.current &&
        !recipientMenuRef.current.contains(e.target)
      ) {
        setShowRecipientMenu(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setShowRecipientMenu(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showRecipientMenu]);

  const { data: commentsResponse, isLoading } = useQuery({
    queryKey: ['comments', taskId],
    queryFn: () => CommentService.getTaskComments(taskId),
    enabled: Boolean(taskId),
  });

  const { data: membersResponse } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => TeamService.getMembers({ limit: 100 }),
  });

  const comments = useMemo(
    () => commentsResponse?.data?.comments || [],
    [commentsResponse]
  );

  const members = useMemo(() => {
    const raw =
      membersResponse?.members || membersResponse?.data?.members || [];
    const seen = new Set();
    return raw.filter((m) => {
      const id = m?._id || m?.id;
      if (!id || !m?.name) return false;
      if (m.status === 'Deactivated' || m.status === 'Invited') return false;
      if (seen.has(String(id))) return false;
      seen.add(String(id));
      return true;
    });
  }, [membersResponse]);

  const chattableMembers = useMemo(
    () =>
      members.filter(
        (m) => String(m._id || m.id) !== String(currentUserId || '')
      ),
    [members, currentUserId]
  );

  const selectedRecipient = useMemo(
    () =>
      chattableMembers.find(
        (m) => String(m._id || m.id) === String(selectedRecipientId)
      ) || null,
    [chattableMembers, selectedRecipientId]
  );

  const filteredRecipientMembers = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return chattableMembers;
    return chattableMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q)
    );
  }, [chattableMembers, recipientQuery]);

  const visibleComments = useMemo(() => {
    if (!selectedRecipient) return comments;

    const recipientId = String(selectedRecipient._id || selectedRecipient.id);
    const escapedName = (selectedRecipient.name || '').replace(
      /[.*+?^${}()|[\]\\]/g,
      '\\$&'
    );
    const recipientMentionRegex = escapedName
      ? new RegExp(`(?:^|\\s)@${escapedName}\\b`, 'i')
      : null;

    return comments.filter((c) => {
      if (c.type === 'system_log') return false;
      const senderId = String(c.user?._id || c.user?.id || '');
      const msgRecipientId = String(
        c.recipient?._id || c.recipient?.id || c.recipient || ''
      );
      if (senderId === recipientId) return true;
      const isOwnMsg =
        Boolean(currentUserId) && senderId === String(currentUserId);
      if (isOwnMsg && msgRecipientId === recipientId) return true;
      if (
        isOwnMsg &&
        recipientMentionRegex &&
        typeof c.content === 'string' &&
        recipientMentionRegex.test(c.content)
      ) {
        return true;
      }
      return false;
    });
  }, [comments, selectedRecipient, currentUserId]);

  const scrollFeedToBottom = (smooth = true) => {
    const el = feedRef.current;
    if (!el) return;
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    setUnreadCount(0);
    isNearBottomRef.current = true;
  };

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    isNearBottomRef.current = nearBottom;
    if (nearBottom && unreadCount > 0) {
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    initialScrollDoneRef.current = false;
  }, [taskId]);

  useEffect(() => {
    if (!isLoading && !initialScrollDoneRef.current && comments.length > 0) {
      initialScrollDoneRef.current = true;
      setTimeout(() => scrollFeedToBottom(false), 0);
    }
  }, [isLoading, comments.length]);

  useEffect(() => {
    if (!isLoading) {
      setTimeout(() => scrollFeedToBottom(false), 0);
    }
  }, [selectedRecipientId, isLoading]);

  useEffect(() => {
    if (!taskId) return undefined;

    socketService.connect();
    socketService.joinMission(taskId);

    const handleSignal = (signal) => {
      if (!signal) return;
      if (signal.task && String(signal.task) !== String(taskId)) return;

      let addedNew = false;
      queryClient.setQueryData(['comments', taskId], (oldData) => {
        const existing = oldData?.data?.comments || [];
        if (existing.some((c) => c._id === signal._id)) {
          return oldData;
        }

        const signalUserId = signal.user?._id || signal.user?.id;
        // Reconcile matching optimistic message from the same sender if signal arrives first
        const optimisticIdx = existing.findIndex(
          (c) =>
            c._optimistic &&
            c._status === 'sending' &&
            String(c.user?._id || c.user?.id || '') ===
              String(signalUserId || '') &&
            c.content === signal.content
        );

        let nextComments;
        if (optimisticIdx !== -1) {
          nextComments = existing.map((c, idx) =>
            idx === optimisticIdx ? signal : c
          );
        } else {
          nextComments = [...existing, signal];
          addedNew = true;
        }

        return {
          ...(oldData || {}),
          data: {
            ...(oldData?.data || {}),
            comments: nextComments,
          },
        };
      });

      const isOwnSignal =
        String(signal.user?._id || signal.user?.id || '') ===
        String(currentUserId || '');

      if (addedNew) {
        if (isOwnSignal || isNearBottomRef.current) {
          setTimeout(() => scrollFeedToBottom(true), 40);
        } else {
          setUnreadCount((prev) => prev + 1);
        }
      }
    };

    socketService.onSignal(handleSignal);

    return () => {
      socketService.offSignal(handleSignal);
      socketService.leaveMission(taskId);
    };
  }, [taskId, queryClient, currentUserId]);

  const addCommentMutation = useMutation({
    mutationFn: ({ taskId: targetTaskId, content, recipientId = null }) =>
      CommentService.addComment(targetTaskId, content, recipientId),
    onMutate: async ({
      content,
      recipientId = null,
      recipientObj = null,
      tempId: providedTempId,
    }) => {
      const tempId =
        providedTempId ||
        `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      await queryClient.cancelQueries({ queryKey: ['comments', taskId] });

      queryClient.setQueryData(['comments', taskId], (oldData) => {
        const existing = oldData?.data?.comments || [];
        const hasExistingTemp = existing.some((c) => c._id === tempId);

        const nextComments = hasExistingTemp
          ? existing.map((c) =>
              c._id === tempId ? { ...c, _status: 'sending', _error: null } : c
            )
          : [
              ...existing,
              {
                _id: tempId,
                _optimistic: true,
                _status: 'sending',
                task: taskId,
                content,
                recipient: recipientObj || recipientId || null,
                type: 'user_comment',
                createdAt: new Date().toISOString(),
                user: {
                  _id: currentUserId || 'self',
                  name: user?.name || 'You',
                  profilePicture: user?.profilePicture,
                },
              },
            ];

        return {
          ...(oldData || {}),
          data: {
            ...(oldData?.data || {}),
            comments: nextComments,
          },
        };
      });

      setTimeout(() => scrollFeedToBottom(true), 20);
      return { tempId };
    },
    onSuccess: (res, _variables, context) => {
      const serverComment = res?.data?.comment;
      const tempId = context?.tempId;

      if (serverComment) {
        queryClient.setQueryData(['comments', taskId], (oldData) => {
          const existing = oldData?.data?.comments || [];
          const alreadyHasServer = existing.some(
            (c) => c._id === serverComment._id
          );

          const nextComments = alreadyHasServer
            ? existing.filter((c) => c._id !== tempId)
            : existing.map((c) => (c._id === tempId ? serverComment : c));

          return {
            ...(oldData || {}),
            data: {
              ...(oldData?.data || {}),
              comments: nextComments,
            },
          };
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ['comments', taskId] });
      }
    },
    onError: (err, _variables, context) => {
      const tempId = context?.tempId;
      queryClient.setQueryData(['comments', taskId], (oldData) => {
        if (!oldData?.data?.comments) return oldData;
        return {
          ...oldData,
          data: {
            ...oldData.data,
            comments: oldData.data.comments.map((c) =>
              c._id === tempId
                ? {
                    ...c,
                    _status: 'failed',
                    _error: err?.message || 'Failed to send',
                  }
                : c
            ),
          },
        };
      });
      notify.error(err, { fallback: 'Failed to send message. You can retry.' });
    },
  });

  const filteredMembers = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q)
      );
    });
  }, [members, mentionQuery]);

  const resizeTextarea = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setNewComment(value);
    resizeTextarea(e.target);

    const cursorPos =
      e.target.selectionStart !== undefined
        ? e.target.selectionStart
        : value.length;
    const textBeforeCursor = value.slice(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/(?:^|\s)@([^\s@]*)$/);

    if (mentionMatch) {
      setMentionQuery(mentionMatch[1] || '');
      setMentionIndex(0);
      setShowMentions(true);
    } else {
      setShowMentions(false);
    }
  };

  const selectMention = (memberName) => {
    const cursorPos =
      textareaRef.current?.selectionStart !== undefined
        ? textareaRef.current.selectionStart
        : newComment.length;
    const textBefore = newComment.slice(0, cursorPos);
    const textAfter = newComment.slice(cursorPos);
    const updatedBefore = textBefore.replace(
      /(^|\s)@([^\s@]*)$/,
      `$1@${memberName} `
    );
    setNewComment(`${updatedBefore}${textAfter}`);
    setShowMentions(false);
    setMentionQuery('');

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(
          updatedBefore.length,
          updatedBefore.length
        );
        resizeTextarea(textareaRef.current);
      }
    }, 0);
  };

  const sendMessage = (
    contentToSend,
    retryTempId = null,
    explicitRecipientId = null
  ) => {
    const trimmed = (contentToSend || '').trim();
    if (!trimmed) return;

    const targetRecipientId = retryTempId
      ? explicitRecipientId
      : selectedRecipient
        ? String(selectedRecipient._id || selectedRecipient.id)
        : null;

    if (!retryTempId) {
      setNewComment('');
      setShowMentions(false);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
    }

    addCommentMutation.mutate({
      taskId,
      content: trimmed,
      recipientId: targetRecipientId,
      recipientObj: selectedRecipient,
      tempId: retryTempId,
    });
  };

  const discardFailedMessage = (tempId) => {
    queryClient.setQueryData(['comments', taskId], (oldData) => {
      if (!oldData?.data?.comments) return oldData;
      return {
        ...oldData,
        data: {
          ...oldData.data,
          comments: oldData.data.comments.filter((c) => c._id !== tempId),
        },
      };
    });
  };

  const handleKeyDown = (e) => {
    if (showMentions && filteredMembers.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % filteredMembers.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex(
          (prev) =>
            (prev - 1 + filteredMembers.length) % filteredMembers.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = filteredMembers[mentionIndex] || filteredMembers[0];
        if (chosen) selectMention(chosen.name);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowMentions(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(newComment);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(newComment);
  };

  return (
    <div className="flex flex-col h-full bg-card border border-border-subtle rounded-xl shadow-sm overflow-hidden">
      {/* Discussion Header */}
      <div className="px-4 py-3 border-b border-border-subtle flex items-center bg-card">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <MessageSquare size={14} />
          </div>
          <h3 className="text-sm font-semibold text-text">Discussion</h3>
        </div>
      </div>

      {/* Quick Recipient Selector (no need to type @) */}
      {chattableMembers.length > 0 && (
        <div
          ref={recipientMenuRef}
          className="px-3.5 py-2 border-b border-border-subtle bg-background-elevated/35 flex items-center gap-2 relative"
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-subtle shrink-0">
            <Users size={12} className="text-primary" />
            <span>Chat with:</span>
          </span>

          <button
            type="button"
            aria-label="Select person to chat with"
            aria-haspopup="menu"
            aria-expanded={showRecipientMenu}
            onClick={() => setShowRecipientMenu((prev) => !prev)}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 bg-card border border-border-subtle hover:border-primary/40 rounded-lg px-2.5 py-1 text-xs font-medium text-text focus:outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              {selectedRecipient && (
                <ChatAvatar member={selectedRecipient} size="sm" />
              )}
              <span className="truncate">
                {selectedRecipient
                  ? selectedRecipient.name
                  : 'Everyone (Team)'}
              </span>
            </span>
            <ChevronDown
              size={13}
              className={`text-text-subtle shrink-0 transition-transform ${
                showRecipientMenu ? 'rotate-180' : ''
              }`}
            />
          </button>

          {selectedRecipient && (
            <button
              type="button"
              onClick={() => {
                setSelectedRecipientId('');
                setShowRecipientMenu(false);
              }}
              title="Switch back to Everyone"
              aria-label="Clear selected person"
              className="p-1 rounded-md text-text-subtle hover:text-text hover:bg-card transition-colors cursor-pointer shrink-0"
            >
              <X size={13} />
            </button>
          )}

          {showRecipientMenu && (
            <div
              role="menu"
              aria-label="Choose person to chat with"
              className="absolute left-3.5 right-3.5 top-full mt-1 bg-card border border-border-subtle rounded-xl shadow-xl z-40 overflow-hidden"
            >
              <div className="p-2 border-b border-border-subtle bg-background-elevated/40">
                <div className="relative flex items-center">
                  <Search
                    size={13}
                    className="absolute left-2.5 text-text-subtle pointer-events-none"
                  />
                  <input
                    ref={recipientSearchRef}
                    type="text"
                    value={recipientQuery}
                    onChange={(e) => setRecipientQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const firstMatch = filteredRecipientMembers[0];
                        if (recipientQuery.trim() && firstMatch) {
                          setSelectedRecipientId(
                            String(firstMatch._id || firstMatch.id)
                          );
                          setShowRecipientMenu(false);
                          textareaRef.current?.focus();
                        } else if (!recipientQuery.trim()) {
                          setSelectedRecipientId('');
                          setShowRecipientMenu(false);
                          textareaRef.current?.focus();
                        }
                      }
                    }}
                    placeholder="Type person name..."
                    aria-label="Type person name to chat with"
                    className="w-full bg-card border border-border-subtle rounded-lg pl-8 pr-7 py-1.5 text-xs text-text placeholder:text-text-subtle focus:outline-none focus:border-primary"
                  />
                  {recipientQuery && (
                    <button
                      type="button"
                      onClick={() => setRecipientQuery('')}
                      aria-label="Clear person search"
                      className="absolute right-2 text-text-subtle hover:text-text cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto p-1">
                {(!recipientQuery.trim() ||
                  'everyone (team)'.includes(
                    recipientQuery.trim().toLowerCase()
                  )) && (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={!selectedRecipientId}
                    onClick={() => {
                      setSelectedRecipientId('');
                      setShowRecipientMenu(false);
                      textareaRef.current?.focus();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer transition-colors ${
                      !selectedRecipientId
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-text hover:bg-background-elevated'
                    }`}
                  >
                    <span>Everyone (Team)</span>
                    {!selectedRecipientId && <Check size={13} />}
                  </button>
                )}

                {filteredRecipientMembers.length > 0 ? (
                  filteredRecipientMembers.map((member) => {
                    const id = String(member._id || member.id);
                    const isSelected = String(selectedRecipientId) === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setSelectedRecipientId(id);
                          setShowRecipientMenu(false);
                          textareaRef.current?.focus();
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-text hover:bg-background-elevated'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-semibold shrink-0 overflow-hidden">
                          {member.profilePicture ? (
                            <img
                              src={member.profilePicture}
                              alt={member.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            member.name[0]?.toUpperCase()
                          )}
                        </span>
                        <span className="truncate flex-1">{member.name}</span>
                        {isSelected && <Check size={13} />}
                      </button>
                    );
                  })
                ) : (
                  <p className="px-2.5 py-3 text-center text-xs text-text-subtle">
                    No person found
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Message Feed */}
      <div className="relative flex-1 min-h-0 bg-background-elevated/45">
        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className="overflow-y-auto px-3 sm:px-4 py-3.5 min-h-[180px] max-h-[380px] sm:max-h-[460px] custom-scrollbar-thin"
        >
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-text-subtle">
              <p className="text-xs font-medium">Loading messages...</p>
            </div>
          ) : visibleComments.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 text-text-subtle">
              <MessageSquare size={26} className="mb-2 opacity-30 text-text" />
              <p className="text-xs font-medium text-text">
                {selectedRecipient
                  ? `No messages with ${selectedRecipient.name} yet`
                  : 'No messages yet'}
              </p>
              <p className="text-[11px] text-text-subtle mt-0.5">
                {selectedRecipient
                  ? `Type a message below to chat with ${selectedRecipient.name}.`
                  : 'Start chatting with your team below.'}
              </p>
            </div>
          ) : (
            visibleComments.map((comment, index) => {
              const prevComment = index > 0 ? visibleComments[index - 1] : null;
              const currentDateLabel = formatDateLabel(comment.createdAt);
              const prevDateLabel = prevComment
                ? formatDateLabel(prevComment.createdAt)
                : '';
              const showDateDivider =
                currentDateLabel && currentDateLabel !== prevDateLabel;

              if (comment.type === 'system_log') {
                return (
                  <React.Fragment key={comment._id || index}>
                    {showDateDivider && (
                      <div className="flex justify-center my-3">
                        <span className="text-[11px] font-medium text-text-subtle bg-card border border-border-subtle px-3 py-0.5 rounded-full shadow-xs">
                          {currentDateLabel}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-center my-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-text-subtle bg-card/80 border border-border-subtle/70 px-3 py-1 rounded-full">
                        <span>{comment.content}</span>
                        {comment.createdAt && (
                          <span className="text-text-subtler">
                            • {formatTime(comment.createdAt)}
                          </span>
                        )}
                      </span>
                    </div>
                  </React.Fragment>
                );
              }

              const senderId = comment.user?._id || comment.user?.id || '';
              const prevSenderId =
                prevComment?.user?._id || prevComment?.user?.id || '';
              const timeDiff = prevComment?.createdAt
                ? new Date(comment.createdAt) - new Date(prevComment.createdAt)
                : Infinity;
              const isGrouped =
                !showDateDivider &&
                prevComment &&
                prevComment.type !== 'system_log' &&
                senderId &&
                String(senderId) === String(prevSenderId) &&
                timeDiff >= 0 &&
                timeDiff < GROUP_WINDOW_MS;

              const isOwn =
                Boolean(currentUserId) &&
                String(senderId) === String(currentUserId);
              const isSending = comment._status === 'sending';
              const isFailed = comment._status === 'failed';
              const displayContent = formatBubbleContent(
                comment.content,
                selectedRecipient?.name
              );

              return (
                <React.Fragment key={comment._id || index}>
                  {showDateDivider && (
                    <div className="flex justify-center my-3">
                      <span className="text-[11px] font-medium text-text-subtle bg-card border border-border-subtle px-3 py-0.5 rounded-full shadow-xs">
                        {currentDateLabel}
                      </span>
                    </div>
                  )}

                  <div
                    className={`flex items-end gap-2 ${
                      isOwn ? 'flex-row-reverse' : 'flex-row'
                    } ${isGrouped ? 'mt-1' : index === 0 ? '' : 'mt-2.5'}`}
                  >
                    {isGrouped ? (
                      <div className="w-6 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChatAvatar member={comment.user} isOwn={isOwn} />
                    )}

                    <div
                      className={`flex flex-col flex-1 min-w-0 ${
                        isOwn ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] px-3 py-1.5 rounded-2xl shadow-xs text-[13px] leading-snug text-left border break-words whitespace-pre-wrap transition-opacity ${
                          isFailed
                            ? 'bg-status-error/10 border-status-error/40 text-text'
                            : isOwn
                              ? `bg-primary/12 border-primary/20 text-text ${
                                  !isGrouped ? 'rounded-br-xs' : ''
                                }`
                              : `bg-card border-border-subtle text-text ${
                                  !isGrouped ? 'rounded-bl-xs' : ''
                                }`
                        } ${isSending ? 'opacity-70' : 'opacity-100'}`}
                      >
                        {!isOwn && !isGrouped && !selectedRecipient && (
                          <div
                            className={`text-[11px] font-semibold mb-0.5 leading-tight ${getSenderColor(
                              comment.user?.name || ''
                            )}`}
                          >
                            {comment.user?.name || 'Team Member'}
                          </div>
                        )}

                        <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5">
                          <span className="min-w-0">
                            {renderContentWithMentions(displayContent, members)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-text-subtler leading-none shrink-0 ml-auto pt-1 select-none">
                            {isSending && !isFailed ? (
                              <>
                                <Clock
                                  size={10}
                                  className="text-text-subtler"
                                />
                                <span>Sending...</span>
                              </>
                            ) : (
                              <>
                                <span>{formatTime(comment.createdAt)}</span>
                                {isOwn && !isFailed && (
                                  <Check size={11} className="text-primary" />
                                )}
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      {isFailed && (
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-status-error">
                          <span className="inline-flex items-center gap-1">
                            <AlertCircle size={11} />
                            Not delivered
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              sendMessage(
                                comment.content,
                                comment._id,
                                comment.recipient?._id ||
                                  comment.recipient?.id ||
                                  comment.recipient ||
                                  null
                              )
                            }
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline cursor-pointer"
                          >
                            <RotateCcw size={10} /> Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => discardFailedMessage(comment._id)}
                            className="inline-flex items-center gap-1 text-text-subtle hover:text-status-error cursor-pointer"
                            aria-label="Discard failed message"
                          >
                            <Trash2 size={10} /> Discard
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => scrollFeedToBottom(true)}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-background-dark text-xs font-medium shadow-lg hover:bg-primary/90 transition-colors cursor-pointer"
          >
            <ArrowDown size={12} />
            <span>
              {unreadCount} new {unreadCount === 1 ? 'message' : 'messages'}
            </span>
          </button>
        )}
      </div>

      {/* Input Area */}
      <div className="p-2.5 sm:p-3 bg-card border-t border-border-subtle relative">
        {showMentions && filteredMembers.length > 0 && (
          <div
            role="listbox"
            aria-label="Mention a team member"
            className="absolute bottom-full left-2 right-2 mb-2 bg-card border border-border-subtle rounded-xl shadow-xl overflow-hidden z-50 max-h-44 overflow-y-auto p-1"
          >
            {filteredMembers.map((member, idx) => (
              <button
                key={member._id || member.id}
                type="button"
                role="option"
                aria-selected={idx === mentionIndex}
                onClick={() => selectMention(member.name)}
                className={`w-full px-2.5 py-2 min-h-[38px] text-left flex items-center gap-2.5 rounded-lg transition-colors text-xs text-text cursor-pointer ${
                  idx === mentionIndex
                    ? 'bg-primary/10 text-primary'
                    : 'hover:bg-background-elevated'
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden">
                  {member.profilePicture ? (
                    <img
                      src={member.profilePicture}
                      alt={member.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    member.name[0]?.toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-medium truncate block">
                    {member.name}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={newComment}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedRecipient
                ? `Message ${selectedRecipient.name}...`
                : 'Write a comment... (Type @ to mention)'
            }
            className="flex-1 bg-background-elevated border border-border-subtle rounded-2xl px-4 py-2.5 text-sm sm:text-[13px] text-text placeholder:text-text-subtle focus:outline-none focus:border-primary transition-colors min-h-[42px] max-h-[120px] resize-none leading-snug"
            aria-label="Write a comment"
          />
          <button
            type="submit"
            disabled={!newComment.trim()}
            title="Send message (Enter)"
            aria-label="Send comment"
            className="w-10 h-10 rounded-full bg-primary text-background-dark flex items-center justify-center shrink-0 hover:bg-primary/90 transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shadow-xs"
          >
            <Send size={15} />
          </button>
        </form>
      </div>

      {/* Scrollbar Styling */}
      <style>{`
        .custom-scrollbar-thin::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar-thin::-webkit-scrollbar-thumb {
          background: rgba(148, 163, 184, 0.25);
          border-radius: 20px;
        }
        .custom-scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background: rgba(148, 163, 184, 0.45);
        }
      `}</style>
    </div>
  );
};

TaskComments.propTypes = {
  taskId: PropTypes.string.isRequired,
};

export default TaskComments;
