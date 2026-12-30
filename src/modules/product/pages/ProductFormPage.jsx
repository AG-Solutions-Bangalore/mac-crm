import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Package, Loader2, Save, ArrowLeft, Wrench, Tag, Award, Cpu, ShieldCheck, IndianRupee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import PageHeader from "@/components/common/page-header";
import LoadingBar from "@/components/loader/loading-bar";
import ImageUpload from "@/components/image-upload/image-upload";
import { resolveProductImageUrl } from "@/utils/productImageUtils";
import { toast } from "sonner";
import { useProductQuery, useCreateProductMutation, useUpdateProductMutation } from "../hooks/useProduct";
import { useActiveServicesQuery } from "../../service/hooks/useService";
import { useActiveCategoriesQuery } from "../../category/hooks/useCategory";
import { useActiveBrandsQuery } from "../../brand/hooks/useBrand";
import MemoizedSelect from "@/components/common/memoized-select";
import { resetPersistedPage } from "@/hooks/usePersistedPage";

const priceFields = [
  { name: "product_price", label: "Sales Price", placeholder: "Enter Sales Price (e.g. 14200)" },
  { name: "product_purchase_price", label: "Purchase Price", placeholder: "Enter Purchase Price", step: "any" },
];

const ProductFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    service_id: "",
    category_id: "",
    brand_id: "",
    product_module: "",
    product_name: "",
    product_warranty: "",
    product_price: "",
    product_purchase_price: "",
    product_status: "Active",
  });

  const [errors, setErrors] = useState({});
  const [productImage, setProductImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [existingImagePreview, setExistingImagePreview] = useState("");
  const [removeImage, setRemoveImage] = useState(false);

  // Active Masters Queries
  const { data: servicesData, isLoading: servicesLoading } = useActiveServicesQuery();
  const { data: categoriesData, isLoading: categoriesLoading } = useActiveCategoriesQuery();
  const { data: brandsData, isLoading: brandsLoading } = useActiveBrandsQuery();

  // TanStack Queries & Mutations
  const { data: fetchedData, isLoading: isFetching, isError } = useProductQuery(id, isEdit);
  const createProductMutation = useCreateProductMutation();
  const updateProductMutation = useUpdateProductMutation();

  const isSubmitting = createProductMutation.isPending || updateProductMutation.isPending;

  useEffect(() => {
    if (isEdit && fetchedData?.data) {
      const data = fetchedData.data;
      setFormData({
        service_id: data.service_id?.toString() || "",
        category_id: data.category_id?.toString() || "",
        brand_id: data.brand_id?.toString() || "",
        product_module: data.product_module || "",
        product_name: data.product_name || "",
        product_warranty: data.product_warranty || "",
        product_price: data.product_price?.toString() || "",
        product_purchase_price: data.product_purchase_price?.toString() ?? "",
        product_status: data.product_status || "Active",
      });
      const preview = resolveProductImageUrl(data, fetchedData?.image_url) || "";
      setProductImage(null);
      setImagePreview(preview);
      setExistingImagePreview(preview);
      setRemoveImage(false);
    }
  }, [isEdit, fetchedData]);

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProductImage(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveImage(false);
  };

  const handleImageRemove = () => {
    setProductImage(null);
    setImagePreview("");
    setRemoveImage(true);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validateForm = () => {
    let newErrors = {};
    for (const { name, label } of priceFields) {
      const value = formData[name];
      if (value && (!Number.isFinite(Number(value)) || Number(value) <= 0)) {
        newErrors[name] = `${label} must be a valid positive number`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const payload = { ...formData, product_image: productImage, removeImage };
      if (isEdit) {
        await updateProductMutation.mutateAsync({
          id,
          data: payload,
        });
        toast.success("Product updated successfully");
      } else {
        await createProductMutation.mutateAsync(payload);
        resetPersistedPage("/product-list");
        toast.success("Product created successfully");
      }
      navigate("/product-list");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Failed to save product");
    }
  };

  const errorBorder = (field) =>
    errors[field] ? "border-red-500 focus-visible:ring-red-500" : "";

  const activeServices = servicesData?.data || [];
  const activeCategories = categoriesData?.data || [];
  const activeBrands = brandsData?.data || [];

  if ((isEdit && isFetching) || servicesLoading || categoriesLoading || brandsLoading) {
    return <LoadingBar />;
  }

  if (isEdit && isError) {
    return (
      <div className="p-5 text-center">
        <p className="text-red-500 font-semibold">Failed to load product details.</p>
        <Button onClick={() => navigate("/product-list")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to List
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full px-5">
      <PageHeader
        icon={Package}
        title={isEdit ? "Edit Product" : "Add Product"}
        description={isEdit ? "Update the product details below" : "Configure a new product master"}
        rightContent={
          <Button variant="outline" onClick={() => navigate("/product-list")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        }
      />

      <Card className="mt-4">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Service Select */}
              <div className="space-y-2">
                <Label>Service</Label>
                <div className="relative">
                  <Wrench className="absolute left-3 top-2.5 h-4 w-4 text-gray-500 z-10" />
                  <MemoizedSelect
                    key={`service-${formData.service_id}`}
                    options={activeServices.map((service) => ({
                      value: service.id?.toString(),
                      label: service.service_name,
                    }))}
                    value={formData.service_id}
                    onChange={(option) => {
                      setFormData((prev) => ({
                        ...prev,
                        service_id: option ? option.value : "",
                      }));
                      setErrors((prev) => ({ ...prev, service_id: "" }));
                    }}
                    placeholder="Select Service"
                    hasError={Boolean(errors.service_id)}
                    hasIcon={true}
                  />
                </div>
                {errors.service_id && (
                  <p className="text-red-500 text-xs">{errors.service_id}</p>
                )}
              </div>

              {/* Category Select */}
              <div className="space-y-2">
                <Label>Category</Label>
                <div className="relative">
                  <Tag className="absolute left-3 top-2.5 h-4 w-4 text-gray-500 z-10" />
                  <MemoizedSelect
                    key={`category-${formData.category_id}`}
                    options={activeCategories.map((category) => ({
                      value: category.id?.toString(),
                      label: category.category_name,
                    }))}
                    value={formData.category_id}
                    onChange={(option) => {
                      setFormData((prev) => ({
                        ...prev,
                        category_id: option ? option.value : "",
                      }));
                      setErrors((prev) => ({ ...prev, category_id: "" }));
                    }}
                    placeholder="Select Category"
                    hasError={Boolean(errors.category_id)}
                    hasIcon={true}
                  />
                </div>
                {errors.category_id && (
                  <p className="text-red-500 text-xs">{errors.category_id}</p>
                )}
              </div>

              {/* Brand Select */}
              <div className="space-y-2">
                <Label>Brand</Label>
                <div className="relative">
                  <Award className="absolute left-3 top-2.5 h-4 w-4 text-gray-500 z-10" />
                  <MemoizedSelect
                    key={`brand-${formData.brand_id}`}
                    options={activeBrands.map((brand) => ({
                      value: brand.id?.toString(),
                      label: brand.brand_name,
                    }))}
                    value={formData.brand_id}
                    onChange={(option) => {
                      setFormData((prev) => ({
                        ...prev,
                        brand_id: option ? option.value : "",
                      }));
                      setErrors((prev) => ({ ...prev, brand_id: "" }));
                    }}
                    placeholder="Select Brand"
                    hasError={Boolean(errors.brand_id)}
                    hasIcon={true}
                  />
                </div>
                {errors.brand_id && (
                  <p className="text-red-500 text-xs">{errors.brand_id}</p>
                )}
              </div>

              {/* Product Module */}
              <div className="space-y-2">
                <Label>Product Module</Label>
                <div className="relative">
                  <Cpu className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    name="product_module"
                    value={formData.product_module}
                    onChange={handleInputChange}
                    className={`${errorBorder("product_module")} pl-10`}
                    placeholder="Enter Product Module (e.g. 4M)"
                  />
                </div>
                {errors.product_module && (
                  <p className="text-red-500 text-xs">{errors.product_module}</p>
                )}
              </div>

              {/* Product Name */}
              <div className="space-y-2 md:col-span-2">
                <Label>Product Name</Label>
                <div className="relative">
                  <Package className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    name="product_name"
                    value={formData.product_name}
                    onChange={handleInputChange}
                    className={`${errorBorder("product_name")} pl-10`}
                    placeholder="Enter Product Name (e.g. 4M - 8 Control)"
                  />
                </div>
                {errors.product_name && (
                  <p className="text-red-500 text-xs">{errors.product_name}</p>
                )}
              </div>

              {/* Product Warranty */}
              <div className="space-y-2">
                <Label>Warranty (In Years)</Label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    name="product_warranty"
                    type="number"
                    value={formData.product_warranty}
                    onChange={handleInputChange}
                    className={`${errorBorder("product_warranty")} pl-10`}
                    placeholder="Enter Warranty in years"
                  />
                </div>
                {errors.product_warranty && (
                  <p className="text-red-500 text-xs">{errors.product_warranty}</p>
                )}
              </div>

              {priceFields.map(({ name, label, placeholder, step }) => (
                <div key={name} className="space-y-2">
                  <Label htmlFor={name}>{label} (₹)</Label>
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                    <Input
                      id={name}
                      name={name}
                      type="number"
                      step={step}
                      value={formData[name]}
                      onChange={handleInputChange}
                      className={`${errorBorder(name)} pl-10`}
                      placeholder={placeholder}
                    />
                  </div>
                  {errors[name] && (
                    <p className="text-red-500 text-xs">{errors[name]}</p>
                  )}
                </div>
              ))}

              {/* Product Image */}
              <div className="space-y-2 md:col-span-2">
                <ImageUpload
                  id="product_image"
                  label="Product Image"
                  selectedFile={productImage}
                  previewImage={imagePreview}
                  onFileChange={handleImageChange}
                  onRemove={handleImageRemove}
                  format="JPG, PNG, WEBP"
                  maxSize={5}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/product-list")}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" /> Save Product
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductFormPage;
