import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { quotationApi } from "../api/quotationApi";

export function useCyearQuery() {
  return useQuery({
    queryKey: ["cyear-list"],
    queryFn: quotationApi.fetchCyear,
    staleTime: 1000 * 60 * 30, // 30 mins
    refetchOnWindowFocus: false,
  });
}

export function useGetProductsForQuotationQuery(categoryIds, serviceIds, enabled = true) {
  return useQuery({
    queryKey: ["products-for-quotation", categoryIds, serviceIds],
    queryFn: () => quotationApi.getProductsForQuotation(categoryIds, serviceIds),
    enabled: !!categoryIds && !!serviceIds && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useQuotationsQuery(page = 1, search = "", status = "all", year = "all") {
  return useQuery({
    queryKey: ["quotations", page, search, status, year],
    queryFn: () => quotationApi.getQuotations(page, search, status, year),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useQuotationQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["quotation", normalizedId],
    queryFn: () => quotationApi.getQuotationById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

const projectRelatedKeys = [["projects"], ["projects-ongoing"], ["projects-completed"]];

export function useCreateQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.createQuotation,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["projects"],
        ["buyer-quotation-summary"],
      ]),
  });
}

export function useUpdateQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => quotationApi.updateQuotation(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation", variables.id?.toString()],
        ["rev-quotations"],
        ["rev-quotation"],
        ...projectRelatedKeys,
        ["buyer-quotation-summary"],
      ]),
  });
}

export function useUpdateQuotationStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => quotationApi.updateQuotationStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation", variables.id?.toString()],
        ...projectRelatedKeys,
        ["buyer-quotation-summary"],
      ]),
  });
}

export function useUpdateQuotationFinishWorkDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, finishWorkDate }) =>
      quotationApi.updateQuotationFinishWorkDate(id, finishWorkDate),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation", variables.id?.toString()],
        ...projectRelatedKeys,
      ]),
  });
}

export function useUpdateQuotationValidateDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, validityDate }) =>
      quotationApi.updateQuotationValidateDate(id, validityDate),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation", variables.id?.toString()],
      ]),
  });
}

export function useDeleteQuotationSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.deleteQuotationSub,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
      ]),
  });
}

export function useRevQuotationsQuery(quotationId, page = 1, search = "", year = "all", enabled = true) {
  const normalizedId = quotationId?.toString() || "";
  return useQuery({
    queryKey: ["rev-quotations", normalizedId, page, search, year],
    queryFn: () => quotationApi.getRevQuotations(quotationId, page, search, year),
    enabled: !!quotationId && enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useRevQuotationQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["rev-quotation", normalizedId],
    queryFn: () => quotationApi.getRevQuotationById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCreateRevQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.createRevQuotation,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation"],
      ]),
  });
}

export function useUpdateRevQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => quotationApi.updateRevQuotation(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation", variables.id?.toString()],
        ...projectRelatedKeys,
      ]),
  });
}

export function useDeleteRevQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.deleteRevQuotation,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation"],
      ]),
  });
}

export function useUpdateRevQuotationStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => quotationApi.updateRevQuotationStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation", variables.id?.toString()],
        ...projectRelatedKeys,
      ]),
  });
}

export function useDeleteRevQuotationSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.deleteRevQuotationSub,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation"],
      ]),
  });
}

export function useApproveRevQuotationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: quotationApi.approveRevQuotation,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["quotations"],
        ["quotation"],
        ["rev-quotations"],
        ["rev-quotation"],
        ...projectRelatedKeys,
        ["buyer-quotation-summary"],
      ]),
  });
}
