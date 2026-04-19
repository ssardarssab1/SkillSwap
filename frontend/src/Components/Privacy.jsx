import './LegalPages.css';

const Privacy = () => {
  return (
    <div className="legal-page">
      <div className="container">
        <div className="legal-surface">
          <h1>Privacy Policy</h1>
          <p>
            This is a demo privacy policy page. If you are deploying SkillSwap in production, replace this content with
            your organization’s privacy policy.
          </p>
          <h2>What we collect</h2>
          <p>Account information, project data you provide, and operational logs required to run the service.</p>
          <h2>How we use it</h2>
          <p>To provide dashboards, project workflow, messaging, and payment status features.</p>
          <h2>Contact</h2>
          <p>For privacy questions, contact support@skillswap.com.</p>
        </div>
      </div>
    </div>
  );
};

export default Privacy;
