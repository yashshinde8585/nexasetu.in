import apiClient from './apiClient';

// Handles task discussion messages and activity logs.
export const getTaskComments = (taskId) => {
  return apiClient.get(`/comments/task/${taskId}`);
};

export const addComment = (taskId, content, recipientId = null) => {
  return apiClient.post(
    `/comments/task/${taskId}`,
    recipientId ? { content, recipientId } : { content },
    { skipToast: true }
  );
};

export default {
  getTaskComments,
  addComment,
};
