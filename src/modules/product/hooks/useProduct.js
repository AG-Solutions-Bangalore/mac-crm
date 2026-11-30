import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { invalidateQueryKeys } from "@/lib/query-client";
import { productApi } from "../api/productApi";

export function useProductsQuery(page = 1, search = "", status = "all", serviceId = "all", perPage = 50) {
  return useQuery({
    queryKey: ["products", page, search, status, serviceId, perPage],
    queryFn: () => productApi.getProducts(page, search, status, serviceId, perPage),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useProductQuery(id, enabled = true) {
  const normalizedId = id?.toString() || "";
  return useQuery({
    queryKey: ["product", normalizedId],
    queryFn: () => productApi.getProductById(id),
    enabled: !!normalizedId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useCreateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: productApi.createProduct,
    onSuccess: () =>
      invalidateQueryKeys(queryClient, [
        ["products"],
        // Quotation form ka product dropdown stale na rahe — turant refresh ho
        ["products-for-quotation"],
      ]),
  });
}

export function useUpdateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => productApi.updateProduct(id, data),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["products"],
        ["product", variables.id?.toString()],
        ["products-for-quotation"],
      ]),
  });
}

export function useUpdateProductStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => productApi.updateProductStatus(id, status),
    onSuccess: (_, variables) =>
      invalidateQueryKeys(queryClient, [
        ["products"],
        ["product", variables.id?.toString()],
        ["products-for-quotation"],
      ]),
  });
}
