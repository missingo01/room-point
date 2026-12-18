import { ReportReview } from "../../moderation-workflows";
const ids=["rep-301","rep-302","rep-303"];
export function generateStaticParams(){return ids.map(id=>({id}));}
export default async function ReportReviewPage({params}:{params:Promise<{id:string}>}){const {id}=await params;return <ReportReview id={id}/>;}
