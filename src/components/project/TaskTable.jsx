import React from 'react';
import { Layers } from 'lucide-react';
import { TASK_STATUS } from '../../constants';

const getPriorityStyle = (priority) => {
  const p = priority?.toLowerCase();
  switch (p) {
    case 'urgent':
      return { dot: 'bg-status-error', text: 'text-status-error' };
    case 'high':
      return { dot: 'bg-status-warning', text: 'text-status-warning' };
    case 'low':
      return { dot: 'bg-status-success', text: 'text-status-success' };
    default:
      return { dot: 'bg-primary', text: 'text-primary' };
  }
};

const formatEffort = (mins) => {
  if (!mins || mins <= 0) return '—';
  if (mins >= 1440) {
    const days = Math.round((mins / 1440) * 10) / 10;
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  if (mins >= 60) {
    const hours = Math.round((mins / 60) * 10) / 10;
    return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
  }
  return `${mins}m`;
};

const TaskTable = ({
  tasks = [],
  sprints = [],
  onTaskClick,
  handleStatusChange,
}) => {
  const resolveSprintName = (task) => {
    if (task.sprintInfo?.name) return task.sprintInfo.name;
    if (task.sprint && typeof task.sprint === 'object' && task.sprint.name) {
      return task.sprint.name;
    }
    const rawSprintId =
      typeof task.sprint === 'string'
        ? task.sprint
        : task.sprint?._id || task.sprint;
    if (rawSprintId && sprints?.length > 0) {
      const matched = sprints.find(
        (s) => String(s._id) === String(rawSprintId)
      );
      if (matched?.name) return matched.name;
    }
    return 'Backlog';
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border-subtle rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-background-elevated/60">
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Ticket ID
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Task Title
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Sprint
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Priority
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Status
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Assignee
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Due Date
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-text-subtle">
                  Effort
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-xs">
              {tasks.length > 0 ? (
                tasks.map((task) => {
                  const ticketId =
                    task.projectKey && task.taskNumber
                      ? `${task.projectKey}-${task.taskNumber}`
                      : task.project?.key && task.taskNumber
                        ? `${task.project.key}-${task.taskNumber}`
                        : task.taskNumber
                          ? `TASK-${task.taskNumber}`
                          : 'TASK';
                  const priorityStyle = getPriorityStyle(task.priority);
                  const isOverdue =
                    task.dueDate &&
                    new Date(task.dueDate) < new Date() &&
                    task.status !== TASK_STATUS.DONE;

                  return (
                    <tr
                      key={task._id}
                      onClick={() => onTaskClick(task)}
                      className="group hover:bg-background-elevated/50 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono font-semibold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded text-xs">
                          {ticketId}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-text group-hover:text-primary transition-colors max-w-xs truncate">
                        {task.title}
                      </td>
                      <td className="px-4 py-3 text-text-subtle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Layers
                            size={13}
                            className="text-text-subtle/80 shrink-0"
                          />
                          <span>{resolveSprintName(task)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${priorityStyle.dot}`}
                          />
                          <span
                            className={`font-medium capitalize ${priorityStyle.text}`}
                          >
                            {task.priority || 'Medium'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleStatusChange(task._id, e.target.value)
                          }
                          className={`text-xs font-medium px-2.5 py-1 rounded-md border appearance-none cursor-pointer focus:outline-none transition-all ${
                            task.status === TASK_STATUS.DONE
                              ? 'bg-status-success/10 border-status-success/30 text-status-success'
                              : task.status === TASK_STATUS.IN_REVIEW
                                ? 'bg-secondary/10 border-secondary/30 text-secondary'
                                : task.status === TASK_STATUS.IN_PROGRESS
                                  ? 'bg-status-warning/10 border-status-warning/30 text-status-warning'
                                  : 'bg-background-elevated border-border-subtle text-text'
                          }`}
                        >
                          <option
                            value={TASK_STATUS.TODO}
                            className="bg-card text-text"
                          >
                            To Do
                          </option>
                          <option
                            value={TASK_STATUS.IN_PROGRESS}
                            className="bg-card text-text"
                          >
                            In Progress
                          </option>
                          <option
                            value={TASK_STATUS.IN_REVIEW}
                            className="bg-card text-text"
                          >
                            In Review
                          </option>
                          <option
                            value={TASK_STATUS.DONE}
                            className="bg-card text-text"
                          >
                            Done
                          </option>
                        </select>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-text-subtle">
                        {task.assignedUser ? (
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                              {task.assignedUser.name?.[0]?.toUpperCase() ||
                                '?'}
                            </div>
                            <span className="text-text font-medium">
                              {task.assignedUser.name}
                            </span>
                          </div>
                        ) : (
                          'Unassigned'
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            isOverdue ? 'text-status-error' : 'text-text-subtle'
                          }`}
                        >
                          {task.dueDate
                            ? isOverdue
                              ? `Overdue • ${new Date(
                                  task.dueDate
                                ).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                })}`
                              : new Date(task.dueDate).toLocaleDateString(
                                  'en-US',
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                  }
                                )
                            : 'No due date'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-text-subtle font-medium">
                        {formatEffort(task.estimatedDuration)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="px-4 py-16 text-center">
                    <span className="text-xs text-text-subtle">
                      No tasks found
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TaskTable;
