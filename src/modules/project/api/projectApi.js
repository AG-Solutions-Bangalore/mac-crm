import apiClient from "@/api/apiClient";
import moment from "moment";

export const normalizeProjectStatus = (value) =>
  String(value ?? "").trim().toLowerCase();

export const getProjectStatus = (item) =>
  item?.quotation_status || item?.project_status || item?.status || "Project";

export const isOngoingProjectStatus = (normalized) =>
  normalized === "ongoing" ||
  normalized === "in progress" ||
  normalized === "in_progress" ||
  normalized === "running";

export const isCompleteProjectStatus = (normalized) =>
  normalized === "completed" ||
  normalized === "complete" ||
  normalized === "finished";

export const isCancelProjectStatus = (normalized) =>
  normalized === "cancel" || normalized === "cancelled";

const isNullOrEmptyDate = (value) => {
  if (value === null || value === undefined) return true;
  const trimmed = String(value).trim();
  return trimmed === "" || trimmed === "0000-00-00";
};

const parseProjectDay = (value) => {
  if (isNullOrEmptyDate(value)) return null;
  const parsed = moment(value);
  return parsed.isValid() ? parsed.startOf("day") : null;
};

export const matchesProjectTabFilter = (
  item,
  tab = "All",
  completedSubFilter = "all",
  referenceDate = moment()
) => {
  const normalizedTab = normalizeProjectStatus(tab);
  if (!normalizedTab || normalizedTab === "all") return true;

  const status = normalizeProjectStatus(getProjectStatus(item));
  const today = moment(referenceDate).startOf("day");

  if (normalizedTab === "pending") {
    if (status !== "pending" && !isOngoingProjectStatus(status)) return false;
    const startDate = parseProjectDay(item?.project_start_date);
    return !startDate || startDate.isSameOrAfter(today, "day");
  }

  if (normalizedTab === "ongoing") {
    if (status !== "pending" && !isOngoingProjectStatus(status)) return false;
    const startDate = parseProjectDay(item?.project_start_date);
    return !startDate || startDate.isSameOrBefore(today, "day");
  }

  if (normalizedTab === "completed" || normalizedTab === "complete") {
    const finishDate =
      item?.quotation_finish_work_date ?? item?.project_finish_work_date;
    if (isNullOrEmptyDate(finishDate)) return false;

    const isAllowedStatus =
      status === "pending" ||
      isOngoingProjectStatus(status) ||
      isCompleteProjectStatus(status) ||
      isCancelProjectStatus(status);
    if (!isAllowedStatus) return false;

    const sub = normalizeProjectStatus(completedSubFilter);
    if (sub === "cancel") {
      return isCancelProjectStatus(status);
    }
    if (sub === "complete") {
      return !isCancelProjectStatus(status);
    }
    return true;
  }

  return true;
};

export const projectApi = {
  // Project CRUD
  getProjects: async (page = 1, search = "", status = "", year = "") => {
    let url = `/project?page=${page}${search ? `&search=${encodeURIComponent(search)}` : ""}`;
    if (status && status !== "all") {
      url += `&status=${encodeURIComponent(status)}&filter=${encodeURIComponent(status)}`;
    }
    if (year && year !== "all") {
      url += `&year=${encodeURIComponent(year)}`;
    }
    const response = await apiClient.get(url);
    return response.data;
  },

  getAllProjects: async (year = "") => {
    const params = new URLSearchParams();
    if (year && year !== "all") {
      params.set("year", year);
    }
    const query = params.toString();
    const url = `/project${query ? `?${query}` : ""}`;
    const response = await apiClient.get(url);
    const payload = response.data;

    // Fetch remaining pages if the backend still returns paginated /project results
    const root = payload?.data ?? payload;
    if (
      root &&
      !Array.isArray(root) &&
      Array.isArray(root.data) &&
      Number(root.last_page) > 1 &&
      Number(root.current_page || 1) === 1
    ) {
      const lastPage = Number(root.last_page);
      const pageRequests = [];
      for (let p = 2; p <= lastPage; p++) {
        const pageParams = new URLSearchParams(params);
        pageParams.set("page", String(p));
        pageRequests.push(apiClient.get(`/project?${pageParams.toString()}`));
      }
      const restResponses = await Promise.all(pageRequests);
      const combined = [...root.data];
      restResponses.forEach((res) => {
        const resRoot = res.data?.data ?? res.data;
        const pageItems = Array.isArray(resRoot?.data)
          ? resRoot.data
          : Array.isArray(resRoot)
            ? resRoot
            : [];
        combined.push(...pageItems);
      });
      return {
        ...payload,
        data: combined,
      };
    }

    return payload;
  },

  getProjectById: async (id) => {
    const response = await apiClient.get(`/project/${id}`);
    return response.data;
  },

  getOngoingProjects: async (page = 1, search = "", year = "") => {
    let url = `/getOngoingProject?page=${page}`;
    if (search) {
      url += `&search=${encodeURIComponent(search)}`;
    }
    if (year && year !== "all") {
      url += `&year=${encodeURIComponent(year)}`;
    }
    const response = await apiClient.get(url);
    return response.data;
  },

  getCompleteProjects: async (page = 1, search = "", year = "") => {
    let url = `/getCompleteProject?page=${page}`;
    if (search) {
      url += `&search=${encodeURIComponent(search)}`;
    }
    if (year && year !== "all") {
      url += `&year=${encodeURIComponent(year)}`;
    }
    const response = await apiClient.get(url);
    return response.data;
  },

  createProject: async (data) => {
    const response = await apiClient.post("/project", data);
    return response.data;
  },

  updateProject: async (id, data) => {
    const response = await apiClient.put(`/project/${id}`, data);
    return response.data;
  },

  deleteProjectSub: async (id) => {
    const response = await apiClient.delete(`/project-sub/${id}`);
    return response.data;
  },

  updateProjectStatus: async (id, status) => {
    const response = await apiClient.patch(`/projects/${id}/status`, {
      quotation_status: status,
      project_status: status,
      status: status,
    });
    return response.data;
  },

  updateProjectStartDate: async (id, startDate) => {
    const response = await apiClient.put(`/update-project-start-date/${id}`, {
      project_start_date: startDate,
    });
    return response.data;
  },

  updateProjectFinishWorkDate: async (id, finishWorkDate) => {
    const response = await apiClient.put(
      `/update-project-finish-work-date/${id}`,
      {
        quotation_finish_work_date: finishWorkDate,
      }
    );
    return response.data;
  },

  getRevProjectHistory: async (quotationRefRev) => {
    const response = await apiClient.post("/getRevProjectHistory", {
      quotation_ref_rev: quotationRefRev,
    });
    return response.data;
  },

  // Revised Project CRUD
  getRevProjects: async (projectId, page = 1, search = "", year = "") => {
    let url = `/rev-project?id=${projectId}&page=${page}${search ? `&search=${encodeURIComponent(search)}` : ""}`;
    if (year && year !== "all") {
      url += `&year=${encodeURIComponent(year)}`;
    }
    const response = await apiClient.get(url);
    return response.data;
  },

  getRevProjectById: async (id) => {
    const response = await apiClient.get(`/rev-project/${id}`);
    return response.data;
  },

  createRevProject: async (data) => {
    const response = await apiClient.post("/rev-project", data);
    return response.data;
  },

  updateRevProject: async (id, data) => {
    const response = await apiClient.put(`/rev-project/${id}`, data);
    return response.data;
  },

  deleteRevProject: async (id) => {
    const response = await apiClient.delete(`/rev-project/${id}`);
    return response.data;
  },

  updateRevProjectStatus: async (id, status) => {
    const response = await apiClient.patch(`/rev-projects/${id}/status`, {
      quotation_status: status,
    });
    return response.data;
  },

  deleteRevProjectSub: async (id) => {
    const response = await apiClient.delete(`/rev-project-sub/${id}`);
    return response.data;
  },

  approveRevProject: async (id) => {
    const response = await apiClient.put(`/rev-project-approved/${id}`);
    return response.data;
  },
};
