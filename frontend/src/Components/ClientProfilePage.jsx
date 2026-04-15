const ClientProfilePage = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  return (
    <div>
      <h2>Profile</h2>
      <div style={{ maxWidth: '520px', border: '1px solid #ddd', borderRadius: '8px', padding: '16px' }}>
        <div><strong>Name:</strong> {user.name || 'N/A'}</div>
        <div><strong>Email:</strong> {user.email || 'N/A'}</div>
        <div><strong>Role:</strong> {user.role || 'N/A'}</div>
      </div>
    </div>
  );
};

export default ClientProfilePage;

