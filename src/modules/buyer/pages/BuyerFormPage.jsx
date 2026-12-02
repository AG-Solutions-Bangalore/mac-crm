import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { User, Mail, Phone, Loader2, Save, ArrowLeft, Activity, FileText, Truck, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from "@/components/common/page-header";
import RedStar from "@/components/RedStar";
import LoadingBar from "@/components/loader/loading-bar";
import { toast } from "sonner";
import { useBuyerQuery, useCreateBuyerMutation, useUpdateBuyerMutation } from "../hooks/useBuyer";

const BuyerFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    buyer_name: "",
    buyer_mobile: "",
    buyer_email: "",
    buyer_gst_no: "",
    buyer_status: "Active",
    buyer_billing: "",
    buyer_shipping: "",
  });

  const [errors, setErrors] = useState({});

  // TanStack Query & Mutations
  const { data: fetchedData, isLoading: isFetching, isError } = useBuyerQuery(id, isEdit);
  const createBuyerMutation = useCreateBuyerMutation();
  const updateBuyerMutation = useUpdateBuyerMutation();

  const isSubmitting = createBuyerMutation.isPending || updateBuyerMutation.isPending;

  useEffect(() => {
    if (isEdit && fetchedData?.data) {
      const buyer = fetchedData.data;
      setFormData({
        buyer_name: buyer.buyer_name || "",
        buyer_mobile: buyer.buyer_mobile || "",
        buyer_email: buyer.buyer_email || "",
        buyer_gst_no: buyer.buyer_gst_no || "",
        buyer_billing: buyer.buyer_billing || "",
        buyer_shipping: buyer.buyer_shipping || "",
        buyer_status: buyer.buyer_status || "Active",
      });
    }
  }, [isEdit, fetchedData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedValue = value;

    if (name === "buyer_mobile") {
      updatedValue = value.replace(/\D/g, "").slice(0, 10);
    }

    setFormData((prev) => ({ ...prev, [name]: updatedValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSelectChange = (value) => {
    setFormData((prev) => ({ ...prev, buyer_status: value }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.buyer_name.trim()) newErrors.buyer_name = "Lead Name is required";
    
    if (!formData.buyer_mobile) {
      newErrors.buyer_mobile = "Mobile number is required";
    } else if (formData.buyer_mobile.length !== 10) {
      newErrors.buyer_mobile = "Mobile must be a 10-digit number";
    }

    if (formData.buyer_email?.trim() && !/\S+@\S+\.\S+/.test(formData.buyer_email.trim())) {
      newErrors.buyer_email = "Invalid email format";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (isEdit) {
        await updateBuyerMutation.mutateAsync({
          id,
          data: formData,
        });
        toast.success("Lead updated successfully");
      } else {
        await createBuyerMutation.mutateAsync(formData);
        toast.success("Lead created successfully");
      }
      navigate("/buyer-list");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Something went wrong");
    }
  };

  if (isEdit && isFetching) return <LoadingBar />;
  if (isEdit && isError) {
    return (
      <div className="p-5 text-center">
        <p className="text-red-500 font-semibold">Failed to load lead details.</p>
        <Button onClick={() => navigate("/buyer-list")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to List
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full px-5">
      <PageHeader
        icon={User}
        title={isEdit ? "Edit Lead" : "Add Lead"}
        description={isEdit ? "Update details of an existing lead" : "Register a new lead in the system"}
        rightContent={
          <Button variant="outline" onClick={() => navigate("/buyer-list")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        }
      />

      <Card className="mt-4">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="buyer_name" className="flex items-center gap-1">
                  Lead Name <RedStar />
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    id="buyer_name"
                    name="buyer_name"
                    value={formData.buyer_name}
                    onChange={handleChange}
                    placeholder="Enter lead name"
                    className="pl-10"
                  />
                </div>
                {errors.buyer_name && <p className="text-xs text-red-500">{errors.buyer_name}</p>}
              </div>

              {/* Mobile */}
              <div className="space-y-2">
                <Label htmlFor="buyer_mobile" className="flex items-center gap-1">
                  Mobile Number <RedStar />
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    id="buyer_mobile"
                    name="buyer_mobile"
                    type="tel"
                    value={formData.buyer_mobile}
                    onChange={handleChange}
                    placeholder="Enter 10-digit mobile"
                    className="pl-10"
                  />
                </div>
                {errors.buyer_mobile && <p className="text-xs text-red-500">{errors.buyer_mobile}</p>}
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="buyer_email" className="flex items-center gap-1">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    id="buyer_email"
                    name="buyer_email"
                    type="email"
                    value={formData.buyer_email}
                    onChange={handleChange}
                    placeholder="Enter email address (optional)"
                    className="pl-10"
                  />
                </div>
                {errors.buyer_email && <p className="text-xs text-red-500">{errors.buyer_email}</p>}
              </div>

              {/* GST No */}
              <div className="space-y-2">
                <Label htmlFor="buyer_gst_no" className="flex items-center gap-1">
                  GST No
                </Label>
                <div className="relative">
                  <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    id="buyer_gst_no"
                    name="buyer_gst_no"
                    value={formData.buyer_gst_no}
                    onChange={handleChange}
                    placeholder="Enter GST number (optional)"
                    className="pl-10"
                  />
                </div>
              </div>

              {/* Status */}
              {isEdit && (
                <div className="space-y-2">
                  <Label htmlFor="buyer_status" className="flex items-center gap-1">Status</Label>
                  <div className="relative">
                    <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 z-10" />
                    <Select value={formData.buyer_status} onValueChange={handleSelectChange}>
                      <SelectTrigger className="w-full pl-10 pr-3">
                        <SelectValue placeholder="Select Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Billing Address */}
              <div className="space-y-2">
                <Label htmlFor="buyer_billing" className="flex items-center gap-1">
                  Billing Address
                </Label>
                <div className="relative">
                  <Receipt className="absolute left-3 top-3.5 h-4 w-4 text-gray-500" />
                  <Textarea
                    id="buyer_billing"
                    name="buyer_billing"
                    value={formData.buyer_billing}
                    onChange={handleChange}
                    className="pl-10 pt-2"
                    placeholder="Enter billing address (optional)"
                    rows={3}
                  />
                </div>
              </div>

              {/* Shipping Address */}
              <div className="space-y-2">
                <Label htmlFor="buyer_shipping" className="flex items-center gap-1">
                  Shipping Address
                </Label>
                <div className="relative">
                  <Truck className="absolute left-3 top-3.5 h-4 w-4 text-gray-500" />
                  <Textarea
                    id="buyer_shipping"
                    name="buyer_shipping"
                    value={formData.buyer_shipping}
                    onChange={handleChange}
                    className="pl-10 pt-2"
                    placeholder="Enter shipping address (optional)"
                    rows={3}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => navigate("/buyer-list")} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" /> Save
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

export default BuyerFormPage;
