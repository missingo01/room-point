import { EnquiryDetail } from "../../owner-workflows";
const ids=["enq-201","enq-202","enq-203"];
export function generateStaticParams(){return ids.map(id=>({id}));}
export default async function OwnerEnquiryDetailPage({params}:{params:Promise<{id:string}>}){const {id}=await params;return <EnquiryDetail id={id}/>;}
