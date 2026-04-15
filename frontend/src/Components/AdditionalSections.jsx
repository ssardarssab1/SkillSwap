import './Home.css';

const platforms = [
  {
    name: 'Facebook',
    icon: 'fab fa-facebook',
    link: 'https://facebook.com/skillswap',
    description: 'Join our Facebook community for updates, discussions, and events.'
  },
  {
    name: 'Twitter',
    icon: 'fab fa-twitter',
    link: 'https://twitter.com/skillswap',
    description: 'Follow us on Twitter for quick tips, news, and announcements.'
  },
  {
    name: 'LinkedIn',
    icon: 'fab fa-linkedin',
    link: 'https://linkedin.com/company/skillswap',
    description: 'Connect with professionals and mentors on our LinkedIn page.'
  },
  {
    name: 'Instagram',
    icon: 'fab fa-instagram',
    link: 'https://instagram.com/skillswap',
    description: 'See our latest stories, achievements, and community highlights on Instagram.'
  }
];

const AdditionalSections = () => (
  <section className="additional-section">
    <h2 className="additional-title">Connect With Us On Other Platforms</h2>
    <div className="platforms-grid">
      {platforms.map(platform => (
        <div className="platform-card" key={platform.name}>
          <i className={platform.icon + " platform-icon"}></i>
          <h3>{platform.name}</h3>
          <p>{platform.description}</p>
          <a href={platform.link} target="_blank" rel="noopener noreferrer" className="platform-btn">
            Visit {platform.name}
          </a>
        </div>
      ))}
    </div>
  </section>
);

export default AdditionalSections;

