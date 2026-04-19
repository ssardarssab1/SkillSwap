import { Outlet } from 'react-router-dom';
import ClientSidebar from './ClientSidebar';
import './ClientDashboardLayout.css';

const ClientDashboardLayout = () => {
  return (
    <div className="client-dashboard-layout">
      <ClientSidebar />
      <main className="client-dashboard-main">
        <Outlet />
      </main>
    </div>
  );
};

export default ClientDashboardLayout;

