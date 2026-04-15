import { useState } from 'react';
import './Home.css';

const resources = [
  {
    title: 'How to Earn a Certificate',
    description: 'Complete courses and assessments to earn verified certificates that showcase your skills and achievements.',
    details: 'Certificates are awarded after successful completion of course modules and assessments. You can download and share your certificates from your dashboard.',
  },
  {
    title: 'How to Upgrade Skills',
    description: 'Access a variety of learning materials and mentorship opportunities to continuously improve and expand your skillset.',
    details: 'Upgrade your skills by enrolling in new courses, participating in workshops, and connecting with mentors for personalized guidance.',
  },
  {
    title: 'Communication & Learning Support',
    description: 'Connect with mentors and peers, join discussion forums, and get support throughout your learning journey.',
    details: 'Our platform offers chat, forums, and live Q&A sessions to help you communicate, collaborate, and get help whenever you need it.',
  },
];

const Resources = () => {
  const [openIndex, setOpenIndex] = useState(null);

  return (
    <section className="resources-section">
      <h2 className="resources-title">Resources</h2>
      <div className="resources-grid">
        {resources.map((resource, idx) => (
          <div
            className={`resource-card${openIndex === idx ? ' open' : ''}`}
            key={resource.title}
            onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
          >
            <h3>{resource.title}</h3>
            <p>{resource.description}</p>
            {openIndex === idx && (
              <div className="resource-details">
                <p>{resource.details}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

export default Resources;

