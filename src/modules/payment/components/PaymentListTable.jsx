import React from "react";
import DataTable from "@/components/common/data-table";
import {
  formatPaymentAmount,
  formatPaymentDate,
} from "../utils/payment-formatters";
import PaymentMobileCard from "./PaymentMobileCard";
import PaymentRowActions from "./PaymentRowActions";
import PaymentTypeFilter from "./PaymentTypeFilter";

const PaymentListTable = ({
  payments,
  isLoading,
  page,
  lastPage,
  total,
  serialStart,
  searchValue,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  onPageChange,
  onEdit,
  onDelete,
  isDeleting,
}) => {
  const columns = [
    {
      header: "Sl No",
      id: "sl_no",
      size: 48,
      cell: ({ row }) => serialStart + row.index + 1,
    },
    {
      header: "Payment Date",
      accessorKey: "payment_date",
      size: 120,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatPaymentDate(row.original.payment_date)}
        </span>
      ),
    },
    {
      header: "Quotation Ref",
      accessorKey: "quotation_ref",
      size: 160,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">
            {row.original.quotation_ref || "-"}
          </span>
          {row.original.buyer_name && (
            <span className="text-[11px] text-muted-foreground">
              {row.original.buyer_name}
            </span>
          )}
        </div>
      ),
    },
    {
      header: "Payment Type",
      accessorKey: "payment_type",
      size: 130,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {row.original.payment_type || "-"}
        </span>
      ),
    },
    {
      header: "Amount (₹)",
      accessorKey: "payment_amount",
      size: 120,
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-semibold text-emerald-600">
          {formatPaymentAmount(row.original.payment_amount)}
        </span>
      ),
    },
    {
      header: "Reference",
      accessorKey: "payment_reference",
      size: 180,
      cell: ({ row }) =>
        row.original.payment_reference ? (
          <span className="break-words [overflow-wrap:anywhere]">
            {row.original.payment_reference}
          </span>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      size: 100,
      enableSorting: false,
      cell: ({ row }) => (
        <PaymentRowActions
          payment={row.original}
          onEdit={onEdit}
          onDelete={onDelete}
          isDeleteDisabled={isDeleting}
        />
      ),
    },
  ];

  const renderMobileCard = (payment, index) => (
    <PaymentMobileCard
      payment={payment}
      index={index}
      serialStart={serialStart}
      onEdit={onEdit}
      onDelete={onDelete}
      isDeleteDisabled={isDeleting}
    />
  );

  return (
    <DataTable
      isLoading={isLoading}
      mobileCard={renderMobileCard}
      extraButton={
        <PaymentTypeFilter
          value={typeFilter}
          onChange={onTypeFilterChange}
        />
      }
      data={payments}
      columns={columns}
      searchPlaceholder="Search Payments..."
      pageSize={50}
      searchValue={searchValue}
      onSearchChange={onSearchChange}
      backendPagination={true}
      page={page}
      totalPages={lastPage}
      totalRecords={total}
      onPageChange={onPageChange}
    />
  );
};

export default PaymentListTable;
