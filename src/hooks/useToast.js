import notify from '../services/toastService';

export const useToast = () => {
  const showSuccess = (message, options) => notify.success(message, options);

  const showError = (errorOrMessage, options) =>
    notify.error(errorOrMessage, options);

  const showWarning = (message, options) => notify.warning(message, options);

  const showInfo = (message, options) => notify.info(message, options);

  const showLoading = (message, options) => notify.loading(message, options);

  const dismiss = (toastId) => notify.dismiss(toastId);

  return {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showLoading,
    dismiss,
    notify,
  };
};

export default useToast;
