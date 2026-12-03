import { useLoaderData } from "react-router-dom";
import { AdminDashboard } from "@/components/admin-dashboard";
import type { adminDashboard } from "@/app/api/admin/dashboard";
import "./admin.css";
import "./admin-map-places.css";

export default function Admin() {
  const data = useLoaderData() as Awaited<ReturnType<typeof adminDashboard>>;
  return <main className="admin-page"><AdminDashboard {...data}/></main>;
}
