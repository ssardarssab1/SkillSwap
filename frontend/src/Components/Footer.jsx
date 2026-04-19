import './Footer.css';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>SkillSwap</h3>
          <p>Learn, Share, and Grow Together</p>
          <div className="social-links">
            <a href="https://www.snapchat.com" target="_blank" rel="noreferrer" aria-label="Snapchat">
              <i className="fab fa-snapchat" aria-hidden="true"></i>
            </a>
            <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="Twitter">
              <i className="fab fa-twitter" aria-hidden="true"></i>
            </a>
            <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn">
              <i className="fab fa-linkedin" aria-hidden="true"></i>
            </a>
            <a href="https://www.instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram">
              <i className="fab fa-instagram" aria-hidden="true"></i>
            </a>
          </div>
        </div>

        <div className="footer-section">
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/contact">Contact</Link></li>
            <li><Link to="/privacy">Privacy</Link></li>
            <li><Link to="/terms">Terms</Link></li>
          </ul>
        </div>

        <div className="footer-section">
          <h4>Contact Info</h4>
          <p><i className="fas fa-envelope"></i> support@skillswap.com</p>
          <p><i className="fas fa-phone"></i> +1 234 567 890</p>
          <p><i className="fas fa-map-marker-alt"></i> 123 Skill Street, Learning City</p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; 2024 SkillSwap. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;

