import PageHeader from "@/components/common/page-header";
import React, { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { usePersistedPage } from "@/hooks/usePersistedPage";
import { usePersistedSearch } from "@/hooks/usePersistedSearch";
import { Edit , Package } from "lucide-react";
import DataTable from "@/components/common/data-table";
import LoadingBar from "@/components/loader/loading-bar";
import ApiErrorPage from "@/components/api-error/api-error";
import ToggleStatus from "@/components/toogle/status-toogle";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProductsQuery } from "../hooks/useProduct";
import { useActiveServicesQuery } from "../../service/hooks/useService";
import { matchesProductSearch } from "@/utils/productSearch";
import ProductThumbnail from "@/components/common/product-thumbnail";
import { resolveProductImageUrl } from "@/utils/productImageUtils";

const ProductListPage = () => {
  const navigate = useNavigate();
  const userType = useSelector((state) => Number(state.auth.user?.user_type));
  const [page, setPage] = usePersistedPage();
  const [searchTerm, setSearchTerm] = usePersistedSearch();
  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");

  const { data: servicesData } = useActiveServicesQuery();
  const services = servicesData?.data || [];

  const { data: responseData, isLoading, isFetching, isError, refetch } = useProductsQuery(
    page,
    searchTerm,
    statusFilter,
    serviceFilter,
    50
  );

  const paginationData = responseData?.data;
  const backendList = paginationData?.data || [];

  // Backend does a loose LIKE search (e.g. "2M" also returns "12M"), so apply
  // hybrid filtering client-side, plus the service filter.
  const productList = useMemo(
    () =>
      backendList.filter(
        (r) =>
          matchesProductSearch(r, searchTerm) &&
          (serviceFilter === "all" ||
            r.service_id?.toString() === serviceFilter)
      ),
    [backendList, searchTerm, serviceFilter]
  );


  const columns = [
    {
      header: "Sl No",
      id: "sl_no",
      cell: ({ row }) => (page - 1) * 50 + row.index + 1,
    },
    {
      header: "Image",
      accessorKey: "product_image",
      enableSorting: false,
      cell: ({ row }) => (
        <ProductThumbnail
          src={resolveProductImageUrl(row.original, responseData?.image_url)}
          size={40}
        />
      ),
    },
    {
      header: "Module",
      accessorKey: "product_module",
    },
    {
      header: "Product Name",
      accessorKey: "product_name",
    },
    {
      header: "Service",
      accessorKey: "service_name",
    },
    {
      header: "Category",
      accessorKey: "category_name",
    },
    {
      header: "Brand",
      accessorKey: "brand_name",
    },
    {
      header: "Sales Price (₹)",
      accessorKey: "product_price",
      cell: ({ row }) => {
        const val = row.original.product_price;
        return val ? `₹${Number(val).toLocaleString("en-IN")}` : "-";
      },
    },
    ...(userType === 2 || userType === 3
      ? [{
          header: "Purchase Price (₹)",
          accessorKey: "product_purchase_price",
          cell: ({ row }) => {
            const price = row.original.product_purchase_price;
            return price == null || price === "" ? "-" : `₹${Number(price).toLocaleString("en-IN")}`;
          },
        }]
      : []),
    {
      header: "Warranty",
      accessorKey: "product_warranty",
      cell: ({ row }) => {
        const val = row.original.product_warranty;
        return val ? `${val} Years` : "-";
      },
    },
    {
      header: "Status",
      accessorKey: "product_status",
      cell: ({ row }) => (
        <ToggleStatus
          initialStatus={row.original.product_status}
          apiUrl={`/products/${row.original.id}/status`}
          payloadKey="product_status"
          onSuccess={refetch}
          method="patch"
          onError={(res) => {
            console.log("Product toggle response:", res);
            const msg = res?.message || "";
            const code = res?.code ?? res?.status;
            if (code === 422 || /service is inactive/i.test(msg)) {
              console.warn("Product service inactive:", res);
              toast.error(
                "The selected service is inactive. Please activate that service or change to an active service, then try again."
              );
            } else {
              toast.error(msg || "Unable to update status");
            }
          }}
        />
      ),
    },
    {
      header: "Actions",
      accessorKey: "actions",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex gap-2">
          <abbr title="Edit Product">
            <Button
              size="icon"
              variant="outline"
              onClick={() => navigate(`/product-list/edit/${row.original.id}`)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </abbr>
        </div>
      ),
    },
  ];

  if (isError && !responseData) return <ApiErrorPage onRetry={refetch} />;

  return (
    <div className="px-5">
      <PageHeader
        icon={Package}
        title="Products"
        description="Manage product catalog items"
      />
      <DataTable
        isLoading={isLoading || isFetching}
        extraButtonFullWidthOnMobile
        extraButton={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={serviceFilter}
              onValueChange={(val) => {
                setServiceFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="All Services" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Services</SelectItem>
                {services.map((service) => (
                  <SelectItem
                    key={service.id}
                    value={service.id?.toString()}
                  >
                    {service.service_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[120px]">
                <SelectValue placeholder="Select Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        data={productList}
        columns={columns}
        searchPlaceholder="Search Product..."
        pageSize={50}
        searchValue={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        addButton={{
          onClick: () => navigate("/product-list/create"),
          label: "Add Product",
        }}
        backendPagination={true}
        page={paginationData?.current_page || 1}
        totalPages={paginationData?.last_page || 1}
        totalRecords={paginationData?.total || 0}
        onPageChange={setPage}
      />
    </div>
  );
};

export default ProductListPage;
