import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import TaskService from '../api/taskApi';
import MetricsService from '../api/metricsApi';
import notify from '../services/toastService';
import { TASK_STATUS } from '../constants';

import { useAuth } from '../context/AuthContext';

const buildCreateTaskPayload = (task) => {
  let estimatedDuration = Number(task.estimatedDuration);
  if (Number.isNaN(estimatedDuration) || estimatedDuration < 0) {
    estimatedDuration = 30;
  }
  if (task.durationUnit === 'hours') {
    estimatedDuration *= 60;
  } else if (task.durationUnit === 'days') {
    estimatedDuration *= 1440;
  }

  const normalizeDate = (value) => {
    if (!value) return undefined;
    return value instanceof Date ? value.toISOString() : String(value);
  };

  const payload = {
    title: task.title?.trim() || '',
    project: task.project,
    status: task.status || TASK_STATUS.TODO,
    priority: task.priority || 'medium',
    type: task.type || 'task',
    durationUnit: task.durationUnit || 'minutes',
    estimatedDuration,
    assignedUser: task.assignedUser || null,
    sprint: task.sprint || null,
  };

  if (task.description !== undefined) {
    payload.description = task.description;
  }
  const dueDate = normalizeDate(task.dueDate);
  if (dueDate) payload.dueDate = dueDate;
  const startDate = normalizeDate(task.startDate);
  if (startDate) payload.startDate = startDate;
  if (task.storyPoints !== undefined) {
    payload.storyPoints = task.storyPoints;
  }
  if (Array.isArray(task.attachments) && task.attachments.length > 0) {
    payload.attachments = task.attachments;
  }

  return payload;
};

// Custom hook managing task querying, state filtration, search indexing, and status updates
// across personal or workspace dashboard scopes.
export const useTasks = (
  initialScope = 'personal',
  initialFilter = 'active',
  userId = null
) => {
  const { authReady, user } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState(initialFilter);
  const [scope, setScope] = useState(initialScope);
  const [search, setSearch] = useState('');

  const {
    data: tasks = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['my-tasks', scope, user?._id],
    queryFn: () =>
      TaskService.getMyTasks(scope).then((res) => res.data?.tasks || []),
    staleTime: 30000,
    gcTime: 1000 * 60 * 5,
    enabled: authReady && !!user,
  });

  // Mutates task status. Uses an optimistic update strategy for perceived instant execution,
  // falling back to previous state if the API request encounters errors.
  const statusMutation = useMutation({
    mutationFn: ({ taskId, newStatus, version }) => {
      const task = tasks.find((t) => t._id === taskId);
      const taskVersion =
        version !== undefined
          ? version
          : task?.__v !== undefined
          ? task.__v
          : task?.version;
      return TaskService.updateTaskStatus(taskId, newStatus, taskVersion);
    },

    onMutate: async ({ taskId, newStatus }) => {
      // Cancel active background queries to prevent race conditions where out-of-order responses
      // might overwrite our optimistic UI state.
      await queryClient.cancelQueries({
        queryKey: ['my-tasks', scope, user?._id],
      });

      const previousTasks = queryClient.getQueryData([
        'my-tasks',
        scope,
        user?._id,
      ]);

      queryClient.setQueryData(['my-tasks', scope, user?._id], (old) => {
        if (!old) return [];
        return old.map((task) =>
          task._id === taskId ? { ...task, status: newStatus } : task
        );
      });

      return { previousTasks };
    },

    onError: (err, variables, context) => {
      // Revert the local cache to the pre-mutation snapshot on request failure.
      queryClient.setQueryData(
        ['my-tasks', scope, user?._id],
        context.previousTasks
      );
      console.error('Optimistic update failed, rolling back:', err);
    },

    onSettled: () => {
      // Refresh all task list variations to ensure alignment with database values.
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
      // Invalidate global dashboard stats to trigger progress indicator refreshes.
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await statusMutation.mutateAsync({ taskId, newStatus });
      return true;
    } catch (err) {
      console.error('Status update failed:', err);
      return false;
    }
  };

  const createTaskMutation = useMutation({
    mutationFn: (taskData) =>
      TaskService.createTask(buildCreateTaskPayload(taskData)),
    onError: (err) => {
      notify.error(err, {
        fallback: 'Could not create task. Please try again.',
      });
    },
    onSuccess: (res, variables) => {
      const createdTask = res.data?.task || res.task;
      MetricsService.trackTaskCreated(createdTask?._id, createdTask?.title);
      notify.success(
        createdTask?.title
          ? `Created task: ${createdTask.title}`
          : 'Task created successfully.'
      );
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
      if (variables?.project) {
        queryClient.invalidateQueries({ queryKey: ['tasks', variables.project] });
        queryClient.invalidateQueries({
          queryKey: ['analytics', variables.project],
        });
      }
      queryClient.invalidateQueries({ queryKey: ['sprint-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      let matchesFilter =
        filter === 'active'
          ? t.status !== TASK_STATUS.DONE
          : filter === 'all' || t.status === filter;

      if (filter === 'due') {
        matchesFilter =
          t.delayStatus?.toLowerCase() === 'delayed' &&
          t.status !== TASK_STATUS.DONE;
      }
      if (filter === 'completed') {
        matchesFilter = t.status === TASK_STATUS.DONE;
      }

      const matchesSearch =
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.project?.name?.toLowerCase().includes(search.toLowerCase()) ||
        t.sprint?.name?.toLowerCase().includes(search.toLowerCase());

      const matchesUser =
        !userId || t.assignedUser === userId || t.assignedUser?._id === userId;

      return matchesFilter && matchesSearch && matchesUser;
    });
  }, [tasks, filter, search, userId]);

  return {
    tasks: filteredTasks,
    allTasks: tasks,
    loading: isLoading,
    error: error?.message || null,
    filter,
    setFilter,
    scope,
    setScope,
    search,
    setSearch,
    handleStatusChange,
    createTask: createTaskMutation.mutateAsync,
    isCreatingTask: createTaskMutation.isPending,
    refreshTasks: refetch,
  };
};

export default useTasks;
