import { Outlet } from 'react-router-dom';
import ClientSidebar from './ClientSidebar';

const ClientDashboardLayout = () => {
  return (
    <div className="client-dashboard-layout" style={{ display: 'flex', minHeight: '100vh' }}>
      <ClientSidebar />
      <main style={{ flex: 1, padding: '2rem' }}>
        <Outlet />
      </main>
    </div>
  );
};

export default ClientDashboardLayout;

