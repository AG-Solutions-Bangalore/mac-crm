import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { faqApi } from "../api/faqApi";

export function useFaqsQuery() {
  return useQuery({
    queryKey: ["faqs"],
    queryFn: faqApi.getFaqs,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useFaqQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["faq", normalizedId],
    queryFn: () => faqApi.getFaqById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCreateFaqMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: faqApi.createFaq,
    onSuccess: () => invalidateQueryKeys(queryClient, [["faqs"]]),
  });
}

export function useUpdateFaqMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => faqApi.updateFaq(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["faqs"],
        ["faq", variables.id?.toString()],
      ]),
  });
}

export function useUpdateFaqStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => faqApi.updateFaqStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["faqs"],
        ["faq", variables.id?.toString()],
      ]),
  });
}

export function useDeleteFaqSubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (faqSubId) => faqApi.deleteFaqSub(faqSubId),
    onSuccess: () => invalidateQueryKeys(queryClient, [["faqs"], ["faq"]]),
  });
}

export function usePageTwoDropdownQuery() {
  return useQuery({
    queryKey: ["page-two-dropdown"],
    queryFn: faqApi.getPageTwoDropdown,
    staleTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });
}
