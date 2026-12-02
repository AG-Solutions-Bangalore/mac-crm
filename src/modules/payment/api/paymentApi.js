import apiClient from "@/api/apiClient";

export const extractPaymentList = (payload) => {
  const root = payload?.data ?? payload;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.payments)) return root.payments;
  return [];
};

export const paymentApi = {
  getPayments: async (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, value);
      }
    });
    const query = searchParams.toString();
    const response = await apiClient.get(`/payment${query ? `?${query}` : ""}`);
    const payload = response.data;

    // If no explicit page was requested and backend returned paginated data, load all pages
    const root = payload?.data ?? payload;
    if (
      !params?.page &&
      root &&
      !Array.isArray(root) &&
      Array.isArray(root.data) &&
      Number(root.last_page) > 1 &&
      Number(root.current_page || 1) === 1
    ) {
      const lastPage = Number(root.last_page);
      const pageRequests = [];
      for (let p = 2; p <= lastPage; p++) {
        const pageParams = new URLSearchParams(searchParams);
        pageParams.set("page", String(p));
        pageRequests.push(apiClient.get(`/payment?${pageParams.toString()}`));
      }
      const restResponses = await Promise.all(pageRequests);
      const combined = [...root.data];
      restResponses.forEach((res) => {
        combined.push(...extractPaymentList(res.data));
      });
      return {
        ...payload,
        data: combined,
      };
    }

    return payload;
  },

  getPaymentById: async (id) => {
    const response = await apiClient.get(`/payment/${id}`);
    return response.data;
  },

  createPayment: async (data) => {
    const response = await apiClient.post("/payment", data);
    return response.data;
  },

  updatePayment: async (id, data) => {
    const response = await apiClient.put(`/payment/${id}`, data);
    return response.data;
  },

  deletePayment: async (id) => {
    const response = await apiClient.delete(`/payment/${id}`);
    return response.data;
  },
};
