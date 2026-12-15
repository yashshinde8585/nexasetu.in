import toast from 'react-hot-toast';

const DEDUPE_WINDOW_MS = 1500;
const API_DEFER_MS = 60;
const MAX_VISIBLE_TOASTS = 3;

const RESPONSE_CODE_MESSAGES = {
  // Success codes
  ACTION_COMPLETED: 'Action completed successfully.',
  SUCCESS: 'Changes saved successfully.',
  OPERATION_SUCCESSFUL: 'Changes saved successfully.',
  PASSWORD_RESET_SUCCESSFUL: 'Password reset successfully. You can now sign in.',
  WORKSPACE_INITIALIZED_SUCCESSFULLY: 'Workspace created successfully.',
  PROJECT_INITIALIZED_SUCCESSFULLY: 'Project created successfully.',
  PROJECT_STATE_SYNCHRONIZED: 'Project updated successfully.',
  INVITATIONS_SENT_SUCCESSFULLY: 'Invitations sent successfully.',
  INVITATION_REVOKED_SUCCESSFULLY: 'Invitation revoked successfully.',
  STATUS_SYNCHRONIZED: 'Task status updated.',
  TASK_STATE_UPDATED: 'Task updated successfully.',
  TASK_METRICS_UPDATED: 'Task updated successfully.',
  TASK_ORCHESTRATED_SUCCESSFULLY: 'Task created successfully.',

  // Error & status codes
  INTERNAL_SERVER_ERROR: 'Something went wrong. Please try again.',
  OPERATIONAL_ERROR: 'Unable to complete this request. Please try again.',
  ERROR: 'Something went wrong. Please try again.',
  UNAUTHORIZED: 'You do not have permission to perform this action.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  ACCESS_DENIED: 'You do not have permission to perform this action.',
  UNAUTHENTICATED: 'Your session has expired. Please sign in again.',
  INVALID_TOKEN: 'Your session is invalid. Please sign in again.',
  TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  CSRF_ERROR: 'Your security session expired. Please refresh and try again.',
  TOO_MANY_REQUESTS: 'Too many requests. Please wait a moment and try again.',
  MALFORMED_JSON: 'Invalid request data. Please check your input.',
  WRITE_CONFLICT: 'Another update happened at the same time. Please refresh and try again.',
  MISSING_FIELDS: 'Please fill in all required fields.',
  VALIDATION_ERROR: 'Please check the highlighted fields and try again.',
  MISSING_FILE: 'Please select a file to upload.',
  NOT_FOUND: 'The requested item could not be found.',
  DUPLICATE_KEY: 'An item with these details already exists.',
  CONFLICT: 'This action conflicts with the current state. Please refresh.',
  NETWORK_ERROR: 'Unable to reach the server. Please check your connection.',
  ERR_NETWORK: 'Unable to reach the server. Please check your connection.',
  BACKEND_UNAVAILABLE: 'The server is temporarily unavailable. Please try again shortly.',
  TIMEOUT: 'The request timed out. Please try again.',
  ECONNABORTED: 'The request timed out. Please try again.',
  FAILED_TO_UPLOAD_TO_CLOUD_STORAGE: 'Failed to upload file. Please try again.',
  REFRESH_FAILED: 'Your session has expired. Please sign in again.',
};

const GENERIC_PHRASE_MAP = {
  'operation successful': 'Changes saved successfully.',
  'operation failed': 'Unable to complete this request. Please try again.',
  'something went very wrong!': 'Something went wrong. Please try again.',
  'something went wrong!': 'Something went wrong. Please try again.',
  'mission protocol failure': 'Something went wrong. Please try again.',
  'network error': 'Unable to reach the server. Please check your connection.',
  'project sector reallocated successfully.': 'Project assignment updated.',
};

const ALL_CAPS_CODE_REGEX = /^[A-Z][A-Z0-9_]{2,}$/;

const humanizeCode = (code) => {
  const words = code
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .join(' ');
  if (!words) return '';
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
};

const statusFallbackMessage = (status) => {
  if (status === 401) return RESPONSE_CODE_MESSAGES.UNAUTHENTICATED;
  if (status === 403) return RESPONSE_CODE_MESSAGES.UNAUTHORIZED;
  if (status === 404) return RESPONSE_CODE_MESSAGES.NOT_FOUND;
  if (status === 409) return RESPONSE_CODE_MESSAGES.CONFLICT;
  if (status === 429) return RESPONSE_CODE_MESSAGES.TOO_MANY_REQUESTS;
  if (status >= 500) return RESPONSE_CODE_MESSAGES.INTERNAL_SERVER_ERROR;
  return null;
};

export const resolveNotificationMessage = (
  input,
  { fallback = 'Something went wrong. Please try again.', code: explicitCode } = {}
) => {
  let rawMessage = '';
  let code = explicitCode || '';
  let status = 0;

  if (typeof input === 'string') {
    rawMessage = input.trim();
  } else if (input && typeof input === 'object') {
    const responseData = input.response?.data || input.data || {};
    status = input.response?.status ?? input.status ?? 0;
    code = code || responseData.code || input.code || '';
    rawMessage = String(
      responseData.message || responseData.error || input.message || ''
    ).trim();
  }

  // 1. Direct lookup if rawMessage is an internal code
  if (rawMessage && RESPONSE_CODE_MESSAGES[rawMessage]) {
    return RESPONSE_CODE_MESSAGES[rawMessage];
  }

  // 2. Direct lookup for known generic/jargon phrases
  const lowerRaw = rawMessage.toLowerCase();
  if (lowerRaw && GENERIC_PHRASE_MAP[lowerRaw]) {
    if (code && RESPONSE_CODE_MESSAGES[code]) {
      return RESPONSE_CODE_MESSAGES[code];
    }
    const statusMsg = statusFallbackMessage(status);
    if (statusMsg) return statusMsg;
    return GENERIC_PHRASE_MAP[lowerRaw];
  }

  // 3. If message is missing or an unknown ALL_CAPS_CODE, prefer mapped code -> status -> fallback
  if (!rawMessage || ALL_CAPS_CODE_REGEX.test(rawMessage)) {
    if (rawMessage && RESPONSE_CODE_MESSAGES[rawMessage]) {
      return RESPONSE_CODE_MESSAGES[rawMessage];
    }
    if (code && RESPONSE_CODE_MESSAGES[code]) {
      return RESPONSE_CODE_MESSAGES[code];
    }
    const statusMsg = statusFallbackMessage(status);
    if (statusMsg) return statusMsg;
    if (rawMessage && ALL_CAPS_CODE_REGEX.test(rawMessage)) {
      return humanizeCode(rawMessage) || fallback;
    }
    return fallback;
  }

  // 4. For 5xx or 403/401 when rawMessage is overly technical, prefer clean mapped message
  if (code && RESPONSE_CODE_MESSAGES[code] && (status >= 500 || code === 'CSRF_ERROR' || code === 'TOO_MANY_REQUESTS')) {
    return RESPONSE_CODE_MESSAGES[code];
  }

  return rawMessage;
};

export const getDefaultApiSuccessMessage = (method, url = '') => {
  const m = method?.toLowerCase();

  // Auth
  if (url.includes('/auth/reset-password')) {
    return RESPONSE_CODE_MESSAGES.PASSWORD_RESET_SUCCESSFUL;
  }
  if (url.includes('/auth/register')) {
    return RESPONSE_CODE_MESSAGES.WORKSPACE_INITIALIZED_SUCCESSFULLY;
  }
  if (url.includes('/auth/activate')) return 'Account activated successfully.';
  if (url.includes('/auth/forgot-password')) {
    return 'Password reset instructions sent to your email.';
  }
  if (url.includes('/auth/change-password')) {
    return 'Password updated successfully.';
  }
  if (url.includes('/auth/avatar')) return 'Profile photo updated.';

  // Notifications
  if (url.includes('/notifications/mark-all-read')) {
    return 'All notifications marked as read.';
  }
  if (url.includes('/notifications/clear-all')) return 'Notifications cleared.';

  // Comments
  if (url.includes('/comments') && m === 'post') return 'Comment posted.';
  if (url.includes('/comments') && m === 'delete') return 'Comment deleted.';

  // Actions
  if (url.includes('/actions/') && url.includes('/approve')) {
    return 'Action approved.';
  }
  if (url.includes('/actions/') && url.includes('/reject')) {
    return 'Action rejected.';
  }

  // Admin
  if (url.includes('/admin/settings')) return 'Workspace settings updated.';
  if (url.includes('/admin/invite-user')) return 'Invitation sent successfully.';
  if (url.includes('/admin/deactivate-user')) return 'Member status updated.';
  if (url.includes('/admin/user-role')) return 'Member role updated.';
  if (url.includes('/admin/role-permissions')) {
    return 'Role permissions updated.';
  }
  if (url.includes('/admin/roles') && m === 'post') {
    return 'Role created successfully.';
  }
  if (url.includes('/admin/teams') && m === 'post') {
    return 'Team created successfully.';
  }
  if (url.includes('/admin/teams') && m === 'delete') return 'Team deleted.';
  if (url.includes('/admin/teams')) return 'Team updated successfully.';

  // Billing
  if (url.includes('/billing/select-plan')) {
    return 'Subscription plan activated.';
  }
  if (url.includes('/billing/cancel')) return 'Subscription cancelled.';

  // Projects
  if (url.includes('/projects') && m === 'post') {
    return RESPONSE_CODE_MESSAGES.PROJECT_INITIALIZED_SUCCESSFULLY;
  }
  if (url.includes('/projects') && m === 'delete') return 'Project deleted.';
  if (url.includes('/projects') && (m === 'patch' || m === 'put')) {
    return RESPONSE_CODE_MESSAGES.PROJECT_STATE_SYNCHRONIZED;
  }

  // Teams
  if (url.includes('/team/invite') && m === 'post') {
    return RESPONSE_CODE_MESSAGES.INVITATIONS_SENT_SUCCESSFULLY;
  }
  if (url.includes('/team/invites') && m === 'delete') {
    return RESPONSE_CODE_MESSAGES.INVITATION_REVOKED_SUCCESSFULLY;
  }
  if (url.includes('/team/revoke')) {
    return RESPONSE_CODE_MESSAGES.INVITATION_REVOKED_SUCCESSFULLY;
  }
  if (url.includes('/team/members')) {
    return 'Member project assignment updated.';
  }

  // Sprints (specific sub-routes before generic /sprints)
  if (url.includes('/sprints') && url.includes('/tasks') && m === 'post') {
    return 'Task(s) added to sprint.';
  }
  if (url.includes('/sprints') && url.includes('/tasks') && m === 'delete') {
    return 'Task moved to product backlog.';
  }
  if (url.includes('/sprints') && url.includes('/start')) {
    return 'Sprint started successfully.';
  }
  if (url.includes('/sprints') && url.includes('/complete')) {
    return 'Sprint completed successfully.';
  }
  if (url.includes('/sprints') && url.includes('/sync')) {
    return 'Sprint synced successfully.';
  }
  if (url.includes('/sprints') && url.includes('/ai-plan')) {
    return 'Sprint plan generated.';
  }
  if (url.includes('/sprints') && m === 'post') {
    return 'Sprint created successfully.';
  }
  if (url.includes('/sprints') && m === 'delete') return 'Sprint deleted.';
  if (url.includes('/sprints')) return 'Sprint updated successfully.';

  // Tasks (specific sub-routes before generic /tasks)
  if (url.includes('/tasks') && url.includes('/status') && m === 'patch') {
    return RESPONSE_CODE_MESSAGES.STATUS_SYNCHRONIZED;
  }
  if (url.includes('/tasks') && url.includes('/block')) {
    return 'Task block status updated.';
  }
  if (url.includes('/tasks') && url.includes('/steps')) {
    return 'Task steps updated.';
  }
  if (url.includes('/tasks') && url.includes('/review')) {
    return 'Task review submitted.';
  }
  if (url.includes('/tasks') && m === 'post') {
    return RESPONSE_CODE_MESSAGES.TASK_ORCHESTRATED_SUCCESSFULLY;
  }
  if (url.includes('/tasks') && m === 'delete') return 'Task deleted.';
  if (url.includes('/tasks') && (m === 'patch' || m === 'put')) {
    return RESPONSE_CODE_MESSAGES.TASK_STATE_UPDATED;
  }

  // GitHub, AI & Strategic
  if (url.includes('/github/connect')) return 'GitHub account connected.';
  if (url.includes('/github/link-project')) {
    return 'Repository linked to project.';
  }
  if (url.includes('/github/approve-tasks')) {
    return 'GitHub task updates approved.';
  }
  if (url.includes('/ai/extract')) return 'Task details generated.';
  if (url.includes('/strategic/generate')) return 'Strategic plan generated.';
  if (url.includes('/strategic/alignment')) {
    return 'Strategic alignment updated.';
  }

  return 'Changes saved successfully.';
};

const recentToasts = new Map();
const activeToastIds = [];
let pendingApiTimer = null;

const cancelPendingApiToast = () => {
  if (pendingApiTimer !== null) {
    clearTimeout(pendingApiTimer);
    pendingApiTimer = null;
  }
};

const pruneRecentToasts = (now) => {
  for (const [key, entry] of recentToasts.entries()) {
    if (now - entry.timestamp > DEDUPE_WINDOW_MS) {
      recentToasts.delete(key);
    }
  }
};

const trackVisibleToast = (id) => {
  if (!id) return;
  const existingIdx = activeToastIds.indexOf(id);
  if (existingIdx !== -1) {
    activeToastIds.splice(existingIdx, 1);
  }
  activeToastIds.push(id);

  while (activeToastIds.length > MAX_VISIBLE_TOASTS) {
    const oldestId = activeToastIds.shift();
    if (oldestId && typeof toast.dismiss === 'function') {
      toast.dismiss(oldestId);
    }
  }
};

const createDedupeId = (type, message) => {
  let hash = 0;
  const raw = `${type}:${message}`;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return `nexa-${type}-${Math.abs(hash)}`;
};

const emitToast = (type, message, options = {}) => {
  const { isAutoApi = false, id: explicitId, ...restOptions } = options;

  if (!isAutoApi) {
    cancelPendingApiToast();
  }

  if (!message) return null;

  const now = Date.now();
  pruneRecentToasts(now);

  const dedupeKey = `${type}:${message}`;
  const recent = recentToasts.get(dedupeKey);
  if (!explicitId && recent && now - recent.timestamp < DEDUPE_WINDOW_MS) {
    return recent.id;
  }

  const toastId = explicitId || createDedupeId(type, message);
  const toastOpts = {
    id: toastId,
    duration: type === 'error' ? 5000 : type === 'warning' ? 4500 : 3500,
    ...restOptions,
  };

  let returnedId = toastId;
  if (type === 'success') {
    returnedId = toast.success(message, toastOpts) || toastId;
  } else if (type === 'error') {
    returnedId = toast.error(message, toastOpts) || toastId;
  } else if (type === 'loading') {
    returnedId =
      toast.loading(message, { ...toastOpts, duration: Infinity }) || toastId;
  } else if (typeof toast === 'function') {
    returnedId =
      toast(message, { ...toastOpts, variant: type }) || toastId;
  } else {
    returnedId = toast.success(message, toastOpts) || toastId;
  }

  recentToasts.set(dedupeKey, { timestamp: now, id: returnedId });
  trackVisibleToast(returnedId);

  return returnedId;
};

export const notify = {
  success(messageOrCode, options = {}) {
    const msg = resolveNotificationMessage(messageOrCode, {
      fallback: options.fallback || 'Changes saved successfully.',
      code: options.code,
    });
    return emitToast('success', msg, options);
  },

  error(errorOrMessage, options = {}) {
    const fallback =
      typeof options === 'string'
        ? options
        : options.fallback || 'Something went wrong. Please try again.';
    const extraOpts = typeof options === 'string' ? {} : options;
    const msg = resolveNotificationMessage(errorOrMessage, {
      fallback,
      code: extraOpts.code,
    });
    return emitToast('error', msg, extraOpts);
  },

  warning(messageOrCode, options = {}) {
    const msg = resolveNotificationMessage(messageOrCode, {
      fallback: options.fallback || 'Please review this warning.',
      code: options.code,
    });
    return emitToast('warning', msg, options);
  },

  info(messageOrCode, options = {}) {
    const msg = resolveNotificationMessage(messageOrCode, {
      fallback: options.fallback || '',
      code: options.code,
    });
    return emitToast('info', msg, options);
  },

  loading(message, options = {}) {
    return emitToast('loading', message, options);
  },

  dismiss(toastId) {
    if (toastId) {
      const idx = activeToastIds.indexOf(toastId);
      if (idx !== -1) activeToastIds.splice(idx, 1);
    } else {
      activeToastIds.length = 0;
    }
    if (typeof toast.dismiss === 'function') {
      toast.dismiss(toastId);
    }
  },

  scheduleApiSuccess(responseData, method, url) {
    cancelPendingApiToast();
    const defaultMsg = getDefaultApiSuccessMessage(method, url);
    const rawMsg = responseData?.message;
    const isGenericBackendMessage =
      !rawMsg ||
      rawMsg.toLowerCase() === 'operation successful' ||
      rawMsg === 'SUCCESS' ||
      rawMsg === 'ACTION_COMPLETED';
    const msg = isGenericBackendMessage
      ? defaultMsg
      : resolveNotificationMessage(rawMsg, {
          fallback: defaultMsg,
          code: responseData?.code,
        });

    pendingApiTimer = setTimeout(() => {
      pendingApiTimer = null;
      emitToast('success', msg, { isAutoApi: true });
    }, API_DEFER_MS);
  },

  scheduleApiError(normalizedError) {
    cancelPendingApiToast();
    const msg = resolveNotificationMessage(normalizedError, {
      fallback: 'Something went wrong. Please try again.',
    });

    pendingApiTimer = setTimeout(() => {
      pendingApiTimer = null;
      emitToast('error', msg, { isAutoApi: true });
    }, API_DEFER_MS);
  },
};

export const resetToastState = () => {
  cancelPendingApiToast();
  recentToasts.clear();
  activeToastIds.length = 0;
};

export default notify;
