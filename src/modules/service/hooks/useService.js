import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { serviceApi } from "../api/serviceApi";

export function useServicesQuery(page = 1, search = "", status = "all") {
  return useQuery({
    queryKey: ["services", page, search, status],
    queryFn: () => serviceApi.getServices(page, search, status),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useServiceQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["service", normalizedId],
    queryFn: () => serviceApi.getServiceById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCreateServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: serviceApi.createService,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [["services"], ["activeServices"]]),
  });
}

export function useUpdateServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => serviceApi.updateService(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["services"],
        ["service", variables.id?.toString()],
        ["activeServices"],
      ]),
  });
}

export function useUpdateServiceStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => serviceApi.updateServiceStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["services"],
        ["service", variables.id?.toString()],
        ["activeServices"],
      ]),
  });
}

export function useDeleteServiceSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subId) => serviceApi.deleteServiceSub(subId),
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["services"],
        ["service"],
        ["activeServices"],
      ]),
  });
}

export function useActiveServicesQuery() {
  return useQuery({
    queryKey: ["activeServices"],
    queryFn: serviceApi.getActiveServices,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
