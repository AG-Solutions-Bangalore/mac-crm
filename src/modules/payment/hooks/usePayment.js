import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { paymentApi } from "../api/paymentApi";

export function usePaymentsQuery(page = 1, search = "", typeFilter = "all") {
  return useQuery({
    queryKey: ["payments", page, search, typeFilter],
    queryFn: () => paymentApi.getPayments(page, search, typeFilter),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function usePaymentOutstandingQuery(enabled = true) {
  return useQuery({
    queryKey: ["payment-outstanding"],
    queryFn: () => paymentApi.getPaymentOutstanding(),
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function usePaymentQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["payment", normalizedId],
    queryFn: () => paymentApi.getPaymentById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

const paymentRelatedKeys = [["payments"], ["payment-outstanding"], ["projects"]];

export function useCreatePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: paymentApi.createPayment,
    onSuccess: () => invalidateQueryKeys(queryClient, paymentRelatedKeys),
  });
}

export function useUpdatePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => paymentApi.updatePayment(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ...paymentRelatedKeys,
        ["payment", variables.id?.toString()],
      ]),
  });
}

export function useDeletePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: paymentApi.deletePayment,
    onSuccess: () => invalidateQueryKeys(queryClient, paymentRelatedKeys),
  });
}
