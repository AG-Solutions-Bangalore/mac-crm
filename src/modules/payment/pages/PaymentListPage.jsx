import React, { useEffect, useState } from "react";
import { IndianRupee } from "lucide-react";
import PageHeader from "@/components/common/page-header";
import ApiErrorPage from "@/components/api-error/api-error";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import { extractPaymentPage } from "../api/paymentApi";
import { usePaymentsQuery } from "../hooks/usePayment";
import PaymentListTable from "../components/PaymentListTable";
import PaymentEditDialog from "../components/PaymentEditDialog";
import PaymentDeleteDialog from "../components/PaymentDeleteDialog";

const PAGE_SIZE = 50;

const PaymentListPage = () => {
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [typeFilter, setTypeFilter] = useState("all");

  const [editingPayment, setEditingPayment] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(null);

  const {
    data: responseData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = usePaymentsQuery(page, searchTerm, typeFilter);

  const { rows, currentPage, lastPage, total, from, perPage } =
    extractPaymentPage(responseData);

  const serialStart =
    from > 0 ? from - 1 : (currentPage - 1) * (perPage || PAGE_SIZE);

  useEffect(() => {
    if (!responseData) return;
    if (page > lastPage) setPage(lastPage);
  }, [responseData, page, lastPage, setPage]);

  const handleSearchChange = (value) => {
    setSearchTerm(value);
    setPage(1);
  };

  const handleTypeFilterChange = (value) => {
    setTypeFilter(value);
    setPage(1);
  };

  if (isError && !responseData) return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-1">
      <PageHeader
        icon={IndianRupee}
        title="Payments"
        description="View and manage all project payments"
      />

      <PaymentListTable
        payments={rows}
        isLoading={isLoading || isFetching}
        page={currentPage}
        lastPage={lastPage}
        total={total}
        serialStart={serialStart}
        searchValue={searchTerm}
        onSearchChange={handleSearchChange}
        typeFilter={typeFilter}
        onTypeFilterChange={handleTypeFilterChange}
        onPageChange={setPage}
        onEdit={setEditingPayment}
        onDelete={setDeletingPayment}
      />

      <PaymentEditDialog
        key={editingPayment?.id || "empty"}
        open={Boolean(editingPayment)}
        onOpenChange={(open) => {
          if (!open) setEditingPayment(null);
        }}
        payment={editingPayment}
        onSaved={refetch}
      />

      <PaymentDeleteDialog
        open={Boolean(deletingPayment)}
        onOpenChange={(open) => {
          if (!open) setDeletingPayment(null);
        }}
        payment={deletingPayment}
        onDeleted={refetch}
      />
    </div>
  );
};

export default PaymentListPage;
