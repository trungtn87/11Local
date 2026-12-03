import "./map-page.css";
import { useLoaderData } from "react-router-dom";
import type { Place } from "@/lib/family";
import {MemoryMap} from "@/components/memory-map";
export const metadata={title:"Gấu đã đi đâu? | Gia đình Gấu"};
export default function MapPage(){const pins=useLoaderData() as Place[];return <main className="wrap"><div className="page-title"><p className="eyebrow">📍 Những nơi đã qua</p><h1>Gấu đã đi đâu?</h1></div><MemoryMap places={pins}/></main>;}
