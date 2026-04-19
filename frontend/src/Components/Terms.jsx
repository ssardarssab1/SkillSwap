import './LegalPages.css';

const Terms = () => {
  return (
    <div className="legal-page">
      <div className="container">
        <div className="legal-surface">
          <h1>Terms of Service</h1>
          <p>
            This is a demo terms page. If you are deploying SkillSwap in production, replace this content with your
            organization’s terms of service.
          </p>
          <h2>Using the platform</h2>
          <p>Use SkillSwap responsibly and only upload content you have rights to share.</p>
          <h2>Payments</h2>
          <p>Payment flows shown in the UI may be simulated depending on your backend configuration.</p>
          <h2>Contact</h2>
          <p>For questions about these terms, contact support@skillswap.com.</p>
        </div>
      </div>
    </div>
  );
};

export default Terms;
