import { resolveNotificationMessage } from '../services/toastService';

// Normalizes error responses from API calls to a consistent format.
export const normalizeError = (error) => {
  const genericMessage = 'Something went wrong. Please try again.';

  if (!error.response) {
    // Network errors, server down, etc.
    const isNetwork =
      error.message === 'Network Error' || error.code === 'ERR_NETWORK';
    const isTimeout =
      error.code === 'ECONNABORTED' ||
      error.message?.toLowerCase().includes('timeout');

    const friendlyMessage = isNetwork
      ? 'Unable to reach the server. Please check your connection.'
      : isTimeout
        ? 'The request timed out. Please try again.'
        : resolveNotificationMessage(error, { fallback: genericMessage });

    return {
      message: friendlyMessage,
      code: isNetwork ? 'NETWORK_ERROR' : isTimeout ? 'TIMEOUT' : error.code || null,
      status: 0,
      data: null,
      isDisconnected: true,
      uiState: 'server-error',
    };
  }

  const { status, data } = error.response;

  // Map status codes to UI states for resilient rendering
  let uiState = 'error';
  if (status === 401) uiState = 'auth-required';
  if (status === 403) uiState = 'access-denied';
  if (status === 404) uiState = 'not-found';
  if (status >= 500) uiState = 'server-error';

  return {
    message: resolveNotificationMessage(error, { fallback: genericMessage }),
    code: data?.code || null,
    status,
    data,
    isDisconnected: false,
    validationErrors: data?.errors || null,
    uiState,
  };
};
