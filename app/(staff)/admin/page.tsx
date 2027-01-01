import { AdminUnavailable } from "./admin-portal";

export const metadata = {
  title: "Administration · Roommx",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminUnavailable />;
}
