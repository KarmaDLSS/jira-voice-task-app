import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type TaskStatus = 'synced' | 'pending' | 'failed';

export interface LocalTask {
  id: string; // local uuid
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  issueTypeId: string;
  issueTypeName: string;
  priority: string;
  status: TaskStatus;
  createdAt: string; // ISO date string
  jiraKey?: string; // e.g., APP-123 if synced
  error?: string;
}

interface TaskState {
  tasks: LocalTask[];
  addTask: (task: LocalTask) => void;
  updateTask: (id: string, updates: Partial<LocalTask>) => void;
  removeTask: (id: string) => void;
  clearTasks: () => void;
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set) => ({
      tasks: [],
      addTask: (task) => set((state) => ({ tasks: [task, ...state.tasks] })),
      updateTask: (id, updates) =>
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
        })),
      removeTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((t) => t.id !== id),
        })),
      clearTasks: () => set({ tasks: [] }),
    }),
    {
      name: 'jira-voice-task-storage', // unique name
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
