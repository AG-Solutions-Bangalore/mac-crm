import React, { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Package } from "lucide-react";
import DataTable from "@/components/common/data-table";
import ApiErrorPage from "@/components/api-error/api-error";
import PageHeader from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { useRevProjectQuery } from "../hooks/useProject";

export const groupProductsByName = (subs = []) => {
  if (!Array.isArray(subs)) return [];
  const grouped = new Map();

  for (const item of subs) {
    const rawName = String(item?.product_name ?? "").trim();
    const productName = rawName || "-";
    const qty =
      Number(
        item?.quotation_sub_quantity ??
          item?.project_sub_quantity ??
          item?.sub_quantity ??
          item?.quantity
      ) || 0;

    grouped.set(productName, (grouped.get(productName) || 0) + qty);
  }

  return Array.from(grouped.entries()).map(([product_name, quantity]) => ({
    product_name,
    quantity,
  }));
};

const RevProjectProductSummaryPage = () => {
  const { id: parentId, revId } = useParams();
  const navigate = useNavigate();

  const {
    data: revData,
    isLoading,
    isError,
    refetch,
  } = useRevProjectQuery(revId, Boolean(revId));

  const revision = revData?.data;
  const summaryRows = useMemo(
    () => groupProductsByName(revision?.subs || []),
    [revision]
  );

  const columns = useMemo(
    () => [
      {
        id: "sl_no",
        header: "Sl No",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {row.index + 1}
          </span>
        ),
      },
      {
        accessorKey: "product_name",
        header: "Product Name",
        cell: ({ row }) => (
          <span className="font-medium text-xs text-foreground">
            {row.original.product_name}
          </span>
        ),
      },
      {
        accessorKey: "quantity",
        header: "Quantity",
        cell: ({ row }) => (
          <span className="font-semibold text-xs text-foreground tabular-nums">
            {row.original.quantity}
          </span>
        ),
      },
    ],
    []
  );

  if (isError) {
    return (
      <ApiErrorPage
        onRetry={refetch}
        message="Unable to load revised project product summary."
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Package}
        title="Product Summary"
        description={
          revision?.quotation_ref_rev
            ? `${revision.quotation_ref_rev}${
                revision?.buyer_name ? ` • ${revision.buyer_name}` : ""
              }`
            : "Grouped product quantities for this revised project"
        }
        rightContent={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/project-list/revised/${parentId}`)}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        }
      />

      <DataTable
        data={summaryRows}
        columns={columns}
        pageSize={50}
        searchPlaceholder="Search product..."
        isLoading={isLoading}
      />
    </div>
  );
};

export default RevProjectProductSummaryPage;
