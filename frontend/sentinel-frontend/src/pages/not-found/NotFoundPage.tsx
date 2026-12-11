import { Link } from 'react-router-dom'
import '@/components/ui/ui.css'
export default function NotFoundPage() {
  return <div className="page-head"><h1>Page not found</h1><p>This page does not exist in the demo environment. <Link to="/dashboard">Back to Dashboard</Link></p></div>
}
