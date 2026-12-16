import React, { useState, useRef, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  ChevronDown,
  Check,
  Search,
  UserPlus,
  UserX,
  Loader2,
} from 'lucide-react';

const formatMemberRole = (member) => {
  if (member?.jobTitle) return member.jobTitle;
  if (!member?.role) return 'Member';
  return member.role
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const TaskAssigneeSelect = ({
  assignedUser,
  members = [],
  currentUser = null,
  canAssign = false,
  isLoadingMembers = false,
  isUpdating = false,
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
      return;
    }

    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => searchInputRef.current?.focus(), 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const assignedId = assignedUser?._id || assignedUser?.id || null;
  const currentUserId = currentUser?._id || currentUser?.id || null;
  const canAssignToSelf =
    Boolean(currentUserId) &&
    String(currentUserId) !== String(assignedId || '');

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const name = (m.name || '').toLowerCase();
      const email = (m.email || '').toLowerCase();
      const role = formatMemberRole(m).toLowerCase();
      return name.includes(q) || email.includes(q) || role.includes(q);
    });
  }, [members, searchTerm]);

  const handleChoose = (member) => {
    const targetId = member ? member._id || member.id : null;
    if (String(targetId || '') === String(assignedId || '')) {
      setIsOpen(false);
      return;
    }
    setIsOpen(false);
    onSelect(member || null);
  };

  return (
    <div className="flex items-center gap-2.5 min-w-0 relative" ref={containerRef}>
      <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary shrink-0 overflow-hidden">
        {assignedUser?.profilePicture ? (
          <img
            src={assignedUser.profilePicture}
            alt={assignedUser.name || 'Assignee'}
            className="w-full h-full object-cover"
          />
        ) : (
          assignedUser?.name?.[0]?.toUpperCase() || '?'
        )}
      </div>

      <div className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-text-subtle">
          Assignee
        </span>

        {!canAssign ? (
          <p
            className="text-xs font-semibold text-text truncate"
            title={assignedUser?.name || 'Unassigned'}
          >
            {assignedUser?.name || 'Unassigned'}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => !isUpdating && setIsOpen((prev) => !prev)}
            disabled={isUpdating}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-label={
              assignedUser?.name
                ? `Assignee: ${assignedUser.name}. Change assignee`
                : 'Assignee: Unassigned. Assign member'
            }
            className="mt-0.5 inline-flex items-center gap-1.5 max-w-full text-left group cursor-pointer rounded-md px-1.5 py-0.5 -ml-1.5 hover:bg-background-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-wait"
          >
            {isUpdating ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-subtle">
                <Loader2 size={12} className="animate-spin text-primary" />
                Updating...
              </span>
            ) : assignedUser?.name ? (
              <>
                <span
                  className="text-xs font-semibold text-text truncate"
                  title={assignedUser.name}
                >
                  {assignedUser.name}
                </span>
                <ChevronDown
                  size={12}
                  className={`text-text-subtle group-hover:text-text transition-transform shrink-0 ${
                    isOpen ? 'rotate-180 text-primary' : ''
                  }`}
                />
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-text-subtle">
                  Unassigned
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary group-hover:bg-primary/20 text-xs font-medium transition-colors">
                  <UserPlus size={11} />
                  Assign member
                </span>
              </span>
            )}
          </button>
        )}
      </div>

      {canAssign && isOpen && (
        <div
          role="listbox"
          aria-label="Assign member"
          className="absolute left-0 top-full mt-2 w-64 sm:w-72 bg-card border border-border-subtle rounded-xl shadow-xl z-[150] overflow-hidden"
        >
          <div className="p-2 border-b border-border-subtle bg-background-elevated/40">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search members..."
                aria-label="Search members"
                className="w-full bg-background-elevated border border-border-subtle rounded-lg pl-8 pr-3 py-1.5 text-xs text-text placeholder:text-text-subtle focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {canAssignToSelf && !searchTerm.trim() && (
              <button
                type="button"
                onClick={() => handleChoose(currentUser)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <UserPlus size={14} className="shrink-0" />
                <span>Assign to me ({currentUser.name})</span>
              </button>
            )}

            {assignedId && !searchTerm.trim() && (
              <button
                type="button"
                onClick={() => handleChoose(null)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium text-text-subtle hover:text-status-error hover:bg-status-error/10 transition-colors cursor-pointer"
              >
                <UserX size={14} className="shrink-0" />
                <span>Unassign task</span>
              </button>
            )}

            {(canAssignToSelf || assignedId) && !searchTerm.trim() && (
              <div className="my-1 border-t border-border-subtle" />
            )}

            {isLoadingMembers && members.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-5 text-xs text-text-subtle">
                <Loader2 size={14} className="animate-spin text-primary" />
                <span>Loading members...</span>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="py-5 px-3 text-center text-xs text-text-subtle">
                {searchTerm.trim()
                  ? 'No matching members found'
                  : 'No team members available'}
              </div>
            ) : (
              filteredMembers.map((member) => {
                const memberId = member._id || member.id;
                const isSelected = String(memberId) === String(assignedId || '');

                return (
                  <button
                    key={memberId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleChoose(member)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-primary/10 text-primary'
                        : 'hover:bg-background-elevated text-text'
                    }`}
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[11px] font-bold text-primary shrink-0 overflow-hidden">
                      {member.profilePicture ? (
                        <img
                          src={member.profilePicture}
                          alt={member.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        member.name?.[0]?.toUpperCase() || '?'
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-text-subtle truncate">
                        {formatMemberRole(member)}
                      </p>
                    </div>
                    {isSelected && <Check size={14} className="text-primary shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

TaskAssigneeSelect.propTypes = {
  assignedUser: PropTypes.shape({
    _id: PropTypes.string,
    id: PropTypes.string,
    name: PropTypes.string,
    email: PropTypes.string,
    profilePicture: PropTypes.string,
  }),
  members: PropTypes.arrayOf(PropTypes.object),
  currentUser: PropTypes.object,
  canAssign: PropTypes.bool,
  isLoadingMembers: PropTypes.bool,
  isUpdating: PropTypes.bool,
  onSelect: PropTypes.func.isRequired,
};

export default TaskAssigneeSelect;
