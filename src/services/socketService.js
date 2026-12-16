import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || '';

export let socket = null;

let getToken = async () => localStorage.getItem('token');
const joinedTasks = new Set();
const joinedProjects = new Set();

export const setTokenGetter = (fn) => {
  getToken = fn;
};

const rejoinRooms = () => {
  if (!socket?.connected) return;
  joinedTasks.forEach((taskId) => {
    socket.emit('join_task', taskId);
  });
  joinedProjects.forEach((projectId) => {
    socket.emit('join_project', projectId);
  });
};

export const connect = (explicitToken = null) => {
  if (socket?.connected && !explicitToken) return;
  if (socket) socket.disconnect();

  socket = io(SOCKET_URL, {
    auth: async (cb) => {
      try {
        const token = explicitToken || (await getToken());
        cb({ token });
      } catch (err) {
        console.error('[SOCKET] Failed to fetch auth token:', err);
        cb({ token: null });
      }
    },
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    timeout: 20000,
    transports: ['websocket', 'polling'],
  });

  socket.on('connect_error', (err) => {
    console.error(`[SOCKET] Connection error: ${err.message}`);
  });

  socket.on('connect', () => {
    rejoinRooms();
  });
};

export const joinMission = (taskId) => {
  if (!taskId) return;
  const id = taskId.toString();
  joinedTasks.add(id);
  if (!socket) connect();
  if (socket?.connected) {
    socket.emit('join_task', id);
  }
};

export const leaveMission = (taskId) => {
  if (!taskId) return;
  const id = taskId.toString();
  joinedTasks.delete(id);
  if (socket?.connected) {
    socket.emit('leave_task', id);
  }
};

export const joinProject = (projectId) => {
  if (!projectId) return;
  const id = projectId.toString();
  joinedProjects.add(id);
  if (!socket) connect();
  if (socket?.connected) {
    socket.emit('join_project', id);
  }
};

export const leaveProject = (projectId) => {
  if (!projectId) return;
  const id = projectId.toString();
  joinedProjects.delete(id);
  if (socket?.connected) {
    socket.emit('leave_project', id);
  }
};

export const onEvent = (event, callback) => {
  if (!socket) connect();
  socket.on(event, callback);
};

export const offEvent = (event, callback) => {
  if (socket) {
    if (callback) {
      socket.off(event, callback);
    } else {
      socket.off(event);
    }
  }
};

export const onSignal = (callback) => {
  onEvent('new_signal', callback);
};

export const offSignal = (callback) => {
  offEvent('new_signal', callback);
};

export const disconnect = () => {
  joinedTasks.clear();
  joinedProjects.clear();
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export default {
  get socket() {
    return socket;
  },
  connect,
  joinMission,
  leaveMission,
  joinProject,
  leaveProject,
  onEvent,
  offEvent,
  onSignal,
  offSignal,
  disconnect,
  setTokenGetter,
};
