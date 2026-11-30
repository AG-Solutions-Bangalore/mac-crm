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

export function useAllProjectsQuery(page = 1, search = "", year = "all", enabled = true) {
  return useQuery({
    queryKey: ["projects", "all", page, search, year],
    queryFn: () => projectApi.getAllProjects(page, search, year),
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
