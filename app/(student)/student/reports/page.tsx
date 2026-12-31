import { ApiStudentReports } from "../../../../src/features/workspace/enquiries";
import { isRealBackend } from "../../../../src/lib/backend/config";
import Link from "next/link";
export default function StudentReportsPage(){return isRealBackend?<ApiStudentReports/>:<main><h1>Private report history</h1><p>Report history is available when connected to the account API. This demo does not store real reports.</p><Link href="/student">Back to student dashboard</Link></main>;}
