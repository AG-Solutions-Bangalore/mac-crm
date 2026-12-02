import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { paymentApi } from "../api/paymentApi";

export function usePaymentsQuery(params = {}, enabled = true) {
  return useQuery({
    queryKey: ["payments", params],
    queryFn: () => paymentApi.getPayments(params),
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

export function useCreatePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: paymentApi.createPayment,
    onSuccess: () => invalidateQueryKeys(queryClient, [["payments"], ["projects"]]),
  });
}

export function useUpdatePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => paymentApi.updatePayment(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["payments"],
        ["payment", variables.id?.toString()],
        ["projects"],
      ]),
  });
}

export function useDeletePaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: paymentApi.deletePayment,
    onSuccess: () => invalidateQueryKeys(queryClient, [["payments"], ["projects"]]),
  });
}
