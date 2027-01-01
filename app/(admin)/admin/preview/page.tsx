import AdminPreview from "../../../../src/features/admin-preview/admin-preview";

export const metadata = {
  title: "Admin preview · Synthetic data · Roommx",
  description: "Public administration preview with fictional records and temporary simulations only.",
  robots: { index: false, follow: false },
};

export default function AdminPreviewPage() {
  return <AdminPreview />;
}
