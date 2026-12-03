import { useLoaderData } from "react-router-dom";
import type { photoView } from "@/app/api/photo-view";
import { PhotoDetails } from "@/components/photo-details";

export default function PhotoPage() {
  const data = useLoaderData() as NonNullable<Awaited<ReturnType<typeof photoView>>>;
  return <main><PhotoDetails key={data.id} {...data}/></main>;
}
