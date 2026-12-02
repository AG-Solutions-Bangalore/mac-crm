import apiClient from "@/api/apiClient";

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
    return response.data;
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
