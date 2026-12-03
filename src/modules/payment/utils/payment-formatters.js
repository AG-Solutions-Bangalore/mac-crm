import moment from "moment";

export const formatPaymentDate = (value) =>
  value ? moment(value).format("DD-MM-YYYY") : "—";

export const formatPaymentAmount = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;
