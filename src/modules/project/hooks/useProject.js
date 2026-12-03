import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { projectApi } from "../api/projectApi";

export function useProjectsQuery(page = 1, search = "", status = "all", year = "all", enabled = true) {
  return useQuery({
    queryKey: ["projects", page, search, status, year],
    queryFn: () => projectApi.getProjects(page, search, status, year),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useAllProjectsQuery(year = "all", enabled = true) {
  return useQuery({
    queryKey: ["projects", "all", year],
    queryFn: () => projectApi.getAllProjects(year),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useOngoingProjectsQuery(page = 1, search = "", year = "all", enabled = true) {
  return useQuery({
    queryKey: ["projects-ongoing", page, search, year],
    queryFn: () => projectApi.getOngoingProjects(page, search, year),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCompleteProjectsQuery(page = 1, search = "", year = "all", enabled = true) {
  return useQuery({
    queryKey: ["projects-completed", page, search, year],
    queryFn: () => projectApi.getCompleteProjects(page, search, year),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useProjectQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["project", normalizedId],
    queryFn: () => projectApi.getProjectById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

const projectListKeys = [["projects"], ["projects-ongoing"], ["projects-completed"]];

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.createProject,
    onSuccess: () => invalidateQueryKeys(queryClient, projectListKeys),
  });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => projectApi.updateProject(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...projectListKeys,
        ["project", variables.id?.toString()],
      ]),
  });
}

export function useUpdateProjectStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => projectApi.updateProjectStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...projectListKeys,
        ["project", variables.id?.toString()],
      ]),
  });
}

export function useUpdateProjectStartDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, startDate }) =>
      projectApi.updateProjectStartDate(id, startDate),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...projectListKeys,
        ["project", variables.id?.toString()],
      ]),
  });
}

export function useUpdateProjectFinishDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, finishDate }) =>
      projectApi.updateProjectFinishWorkDate(id, finishDate),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...projectListKeys,
        ["project", variables.id?.toString()],
      ]),
  });
}

export function useDeleteProjectSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.deleteProjectSub,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [...projectListKeys, ["project"]]),
  });
}

const revProjectKeys = [...projectListKeys, ["project"], ["rev-projects"], ["rev-project"]];

export function useRevProjectsQuery(projectId, page = 1, search = "", year = "all", enabled = true) {
  const normalizedId = projectId?.toString() || "";
  return useQuery({
    queryKey: ["rev-projects", normalizedId, page, search, year],
    queryFn: () => projectApi.getRevProjects(projectId, page, search, year),
    enabled: !!projectId && enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useRevProjectQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["rev-project", normalizedId],
    queryFn: () => projectApi.getRevProjectById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCreateRevProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.createRevProject,
    onSuccess: () => invalidateQueryKeys(queryClient, revProjectKeys),
  });
}

export function useUpdateRevProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => projectApi.updateRevProject(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...revProjectKeys,
        ["rev-project", variables.id?.toString()],
      ]),
  });
}

export function useUpdateRevProjectStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => projectApi.updateRevProjectStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...revProjectKeys,
        ["rev-project", variables.id?.toString()],
      ]),
  });
}

export function useDeleteRevProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.deleteRevProject,
    onSuccess: () => invalidateQueryKeys(queryClient, revProjectKeys),
  });
}

export function useDeleteRevProjectSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.deleteRevProjectSub,
    onSuccess: () => invalidateQueryKeys(queryClient, revProjectKeys),
  });
}

export function useApproveRevProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: projectApi.approveRevProject,
    onSuccess: () => invalidateQueryKeys(queryClient, revProjectKeys),
  });
}
