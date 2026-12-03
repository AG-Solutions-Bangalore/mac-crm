import LoginPage from "@/modules/auth/pages/LoginPage";
import ForgotPasswordPage from "@/modules/auth/pages/ForgotPasswordPage";
import BlogListPage from "@/modules/blog/pages/BlogListPage";
import BlogFormPage from "@/modules/blog/pages/BlogFormPage";
import NotFound from "@/app/errors/not-found";
import FaqFormPage from "@/modules/faq/pages/FaqFormPage";
import FaqListPage from "@/modules/faq/pages/FaqListPage";
import GalleryListPage from "@/modules/gallery/pages/GalleryListPage";
import GalleryFormPage from "@/modules/gallery/pages/GalleryFormPage";
import LectureFormPage from "@/modules/lecture-youtube/pages/LectureFormPage";
import LectureListPage from "@/modules/lecture-youtube/pages/LectureListPage";
import PlaylistListPage from "@/modules/lecture-youtube/pages/PlaylistListPage";
import PopupList from "@/app/popup/popup";
import Settings from "@/app/setting/setting";
import SidePopupList from "@/app/sidepopup/sidepopup-list";
import StudentCertificate from "@/app/student/student-certificate";
import StudentForm from "@/app/student/student-form";
import StudentMap from "@/app/student/student-map";
import StudentOfficeImage from "@/app/student/student-officeimage";
import StudentRecentPassOut from "@/app/student/student-recentpassout";
import StudentStory from "@/app/student/student-story";
import StudentTestimonial from "@/app/student/student-testimonial";
import StudenTop from "@/app/student/student-top";
import StudentYoutube from "@/app/student/student-youtube";
import Maintenance from "@/components/common/maintenance";
import ErrorBoundary from "@/components/error-boundry/error-boundry";
import LoadingBar from "@/components/loader/loading-bar";
import { Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import AuthRoute from "./auth-route";
import ProtectedRoute from "./protected-route";
import RoleGuard from "@/components/common/role-guard";
import StudenScreenShot from "@/app/student/student-screenshot";
import NotificationListPage from "@/modules/notification/pages/NotificationListPage";
import Dashboard from "@/app/dashboard/home";
import ServiceListPage from "@/modules/service/pages/ServiceListPage";
import ServiceFormPage from "@/modules/service/pages/ServiceFormPage";
import ClientListPage from "@/modules/client/pages/ClientListPage";
import ClientFormPage from "@/modules/client/pages/ClientFormPage";
import RequestListPage from "@/modules/service-request/pages/RequestListPage";
import Client from "@/app/reports/Client";
import BuyerBilling from "@/app/reports/BuyerBilling";
import Request_service from "@/app/reports/Request_service";
import QuotationReportPage from "@/modules/quotation/pages/QuotationReportPage";
import ComplaintListPage from "@/modules/complaint/pages/ComplaintListPage";

// New Modules (Modular Architecture)
import BuyerListPage from "@/modules/buyer/pages/BuyerListPage";
import BuyerFormPage from "@/modules/buyer/pages/BuyerFormPage";
import PropertyListPage from "@/modules/property/pages/PropertyListPage";
import PropertyFormPage from "@/modules/property/pages/PropertyFormPage";
import FloorListPage from "@/modules/floor/pages/FloorListPage";
import FloorFormPage from "@/modules/floor/pages/FloorFormPage";

// Area, Brand, Category Masters
import AreaListPage from "@/modules/area/pages/AreaListPage";
import AreaFormPage from "@/modules/area/pages/AreaFormPage";
import BrandListPage from "@/modules/brand/pages/BrandListPage";
import BrandFormPage from "@/modules/brand/pages/BrandFormPage";
import CategoryListPage from "@/modules/category/pages/CategoryListPage";
import CategoryFormPage from "@/modules/category/pages/CategoryFormPage";
import ProductListPage from "@/modules/product/pages/ProductListPage";
import ProductFormPage from "@/modules/product/pages/ProductFormPage";
import QuotationListPage from "@/modules/quotation/pages/QuotationListPage";
import QuotationFormPage from "@/modules/quotation/pages/QuotationFormPage";
import RevQuotationListPage from "@/modules/quotation/pages/RevQuotationListPage";
import RevQuotationFormPage from "@/modules/quotation/pages/RevQuotationFormPage";
import ProjectListPage from "@/modules/project/pages/ProjectListPage";
import ProjectFormPage from "@/modules/project/pages/ProjectFormPage";
import RevProjectListPage from "@/modules/project/pages/RevProjectListPage";
import RevProjectFormPage from "@/modules/project/pages/RevProjectFormPage";
import RevProjectProductSummaryPage from "@/modules/project/pages/RevProjectProductSummaryPage";
import PaymentListPage from "@/modules/payment/pages/PaymentListPage";
import PaymentOutstandingPage from "@/modules/payment/pages/PaymentOutstandingPage";
import SalesTeamListPage from "@/modules/sales-team/pages/SalesTeamListPage";
import SalesTeamFormPage from "@/modules/sales-team/pages/SalesTeamFormPage";

function AppRoutes() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<AuthRoute />}>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/forgot-password"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ForgotPasswordPage />
              </Suspense>
            }
          />
          <Route path="/maintenance" element={<Maintenance />} />
        </Route>

        <Route
          path="/dashboard"
          element={
            <Suspense fallback={<LoadingBar />}>
              <Dashboard />
            </Suspense>
          }
        />

        <Route path="/" element={<ProtectedRoute />}>
          <Route
            path="/service-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ServiceListPage />
              </Suspense>
            }
          />
          <Route
            path="/service-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ServiceFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/service-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ServiceFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Clients */}
          <Route
            path="/client-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ClientListPage />
              </Suspense>
            }
          />
          <Route
            path="/client-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ClientFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/client-list/create-relation/"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ClientFormPage isRelation={true} />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/client-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ClientFormPage isEdit={true} />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Buyers */}
          <Route
            path="/buyer-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <BuyerListPage />
              </Suspense>
            }
          />
          <Route
            path="/buyer-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <BuyerFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/buyer-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <BuyerFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Properties */}
          <Route
            path="/property-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <PropertyListPage />
              </Suspense>
            }
          />
          <Route
            path="/property-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <PropertyFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/property-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <PropertyFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Floors */}
          <Route
            path="/floor-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FloorListPage />
              </Suspense>
            }
          />
          <Route
            path="/floor-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <FloorFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/floor-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <FloorFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Areas */}
          <Route
            path="/area-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <AreaListPage />
              </Suspense>
            }
          />
          <Route
            path="/area-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <AreaFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/area-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <AreaFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Brands */}
          <Route
            path="/brand-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <BrandListPage />
              </Suspense>
            }
          />
          <Route
            path="/brand-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <BrandFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/brand-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <BrandFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Sales Team */}
          <Route
            path="/sales-team-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <SalesTeamListPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/sales-team-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <SalesTeamFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/sales-team-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <SalesTeamFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Categories */}
          <Route
            path="/category-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <CategoryListPage />
              </Suspense>
            }
          />
          <Route
            path="/category-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <CategoryFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/category-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <CategoryFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Products */}
          <Route
            path="/product-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ProductListPage />
              </Suspense>
            }
          />
          <Route
            path="/product-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ProductFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/product-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard disallowRoles={[4]}>
                  <ProductFormPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Quotations */}
          <Route
            path="/quotation-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <QuotationListPage />
              </Suspense>
            }
          />
          <Route
            path="/quotation-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <QuotationFormPage />
              </Suspense>
            }
          />
          <Route
            path="/quotation-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <QuotationFormPage />
              </Suspense>
            }
          />

          {/* Revised Quotations */}
          <Route
            path="/quotation-list/revised/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevQuotationListPage />
              </Suspense>
            }
          />
          <Route
            path="/quotation-list/revised/:id/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevQuotationFormPage />
              </Suspense>
            }
          />
          <Route
            path="/quotation-list/revised/:id/edit/:revId"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevQuotationFormPage />
              </Suspense>
            }
          />

          {/* Projects */}
          <Route
            path="/project-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ProjectListPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ProjectFormPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ProjectFormPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/revised/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevProjectListPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/revised/:id/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevProjectFormPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/revised/:id/edit/:revId"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevProjectFormPage />
              </Suspense>
            }
          />
          <Route
            path="/project-list/revised/:id/product-summary/:revId"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RevProjectProductSummaryPage />
              </Suspense>
            }
          />

          {/* Payments */}
          <Route
            path="/payment-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <PaymentListPage />
              </Suspense>
            }
          />
          <Route
            path="/payment-outstanding"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[2, 3]}>
                  <PaymentOutstandingPage />
                </RoleGuard>
              </Suspense>
            }
          />

          {/* Service-request */}
          <Route
            path="/service-request"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RequestListPage />
              </Suspense>
            }
          />

          {/* notification */}
          <Route
            path="/notification-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <NotificationListPage />
              </Suspense>
            }
          />

          {/* Complaint */}
          <Route
            path="/complaint-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <ComplaintListPage />
              </Suspense>
            }
          />

          {/* Reports */}
          <Route
            path="/client-report"
            element={
              <Suspense fallback={<LoadingBar />}>
                <Client />
              </Suspense>
            }
          />
          <Route
            path="/buyer-billing-report"
            element={
              <Suspense fallback={<LoadingBar />}>
                <BuyerBilling />
              </Suspense>
            }
          />
          <Route
            path="/service-request-report"
            element={
              <Suspense fallback={<LoadingBar />}>
                <Request_service />
              </Suspense>
            }
          />
          <Route
            path="/quotation-report/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <QuotationReportPage />
              </Suspense>
            }
          />

          {/* old routes --------------------------------------------------------------------- */}
          <Route
            path="/lecture-youtube"
            element={
              <Suspense fallback={<LoadingBar />}>
                <LectureListPage />
              </Suspense>
            }
          />
          <Route
            path="/lecture-youtube/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <LectureFormPage />
              </Suspense>
            }
          />
          <Route
            path="/lecture-youtube/:id/edit"
            element={
              <Suspense fallback={<LoadingBar />}>
                <LectureFormPage />
              </Suspense>
            }
          />
          <Route
            path="/lecture-youtube/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <LectureFormPage />
              </Suspense>
            }
          />
          <Route
            path="/lecture-youtube-playlist"
            element={
              <Suspense fallback={<LoadingBar />}>
                <PlaylistListPage />
              </Suspense>
            }
          />
          <Route
            path="/student-testimonial"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentTestimonial />
              </Suspense>
            }
          />
          <Route
            path="/student-youtube"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentYoutube />
              </Suspense>
            }
          />
          <Route
            path="/student-certificate"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentCertificate />
              </Suspense>
            }
          />
          <Route
            path="/student-story"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentStory />
              </Suspense>
            }
          />
          <Route
            path="/student-recent-passout"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentRecentPassOut />
              </Suspense>
            }
          />
          <Route
            path="/student-map"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentMap />
              </Suspense>
            }
          />
          <Route
            path="/student-top"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudenTop />
              </Suspense>
            }
          />
          <Route
            path="/student-screenshot"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudenScreenShot />
              </Suspense>
            }
          />
          <Route
            path="/student-top"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudenTop />
              </Suspense>
            }
          />
          <Route
            path="/student-officeimage"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentOfficeImage />
              </Suspense>
            }
          />
          <Route
            path="/student/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentForm />
              </Suspense>
            }
          />
          <Route
            path="/student/:id/edit"
            element={
              <Suspense fallback={<LoadingBar />}>
                <StudentForm />
              </Suspense>
            }
          />

          <Route
            path="/popup-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <PopupList />
              </Suspense>
            }
          />
          <Route
            path="/side-popup-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <SidePopupList />
              </Suspense>
            }
          />

          {/* <Route
            path="/company-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <NotificationList />
              </Suspense>
            }
          /> */}

          <Route
            path="/faq-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FaqListPage />
              </Suspense>
            }
          />
          <Route
            path="/add-faq"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FaqFormPage />
              </Suspense>
            }
          />
          <Route
            path="/faq-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FaqFormPage />
              </Suspense>
            }
          />
          <Route
            path="/edit-faq/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FaqFormPage />
              </Suspense>
            }
          />
          <Route
            path="/faq-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <FaqFormPage />
              </Suspense>
            }
          />
          <Route
            path="/settings"
            element={
              <Suspense fallback={<LoadingBar />}>
                <Settings />
              </Suspense>
            }
          />

          {/* Blog & Gallery — superadmin only (user_type=3) */}
          <Route
            path="/blog-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <BlogListPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/blog-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <BlogFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/blog-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <BlogFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/gallery-list"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <GalleryListPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/gallery-list/create"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <GalleryFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
          <Route
            path="/gallery-list/edit/:id"
            element={
              <Suspense fallback={<LoadingBar />}>
                <RoleGuard allow={[3]}>
                  <GalleryFormPage />
                </RoleGuard>
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default AppRoutes;
