import { api } from "@/lib/axios";

export interface ActivityLogItem {
  id: string;
  accountId: string;
  loginId: string;
  accessTime: string;
  ipAddress: string;
  module: string;
  action: string;
  description: string;
  method: string;
  endpoint: string;
  resourceId: string;
  device: string;
  metadata: Record<string, any>;
  statusCode: number;
  userAgent: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogsQuery {
  page?: number;
  limit?: number;
  module?: string;
  action?: string;
  accountId?: string;
  ipAddress?: string;
  startDate?: string;
  endDate?: string;
}

const wrap = (r: any) => r.data?.data ?? r.data;

export const activityLogsService = {
  getAll: (params: ActivityLogsQuery = {}) =>
    api.get("/activity-logs", { params }).then(wrap),

  getByModule: (params: Pick<ActivityLogsQuery, "startDate" | "endDate">) =>
    api.get("/activity-logs/by-module", { params }).then(wrap),

  getTopUsers: (params: Pick<ActivityLogsQuery, "startDate" | "endDate" | "limit">) =>
    api.get("/activity-logs/top-users", { params }).then(wrap),

  getMyLogs: (params: ActivityLogsQuery = {}) =>
    api.get("/activity-logs/my-logs", { params }).then(wrap),
};
