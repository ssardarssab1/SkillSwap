import './Footer.css';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>SkillSwap</h3>
          <p>Learn, Share, and Grow Together</p>
          <div className="social-links">
            <a href="#"><i className="fab fa-snapchat"></i></a>
            <a href="#"><i className="fab fa-twitter"></i></a>
            <a href="#"><i className="fab fa-linkedin"></i></a>
            <a href="#"><i className="fab fa-instagram"></i></a>
          </div>
        </div>

        <div className="footer-section">
          <h4>Quick Links</h4>
          <ul>
            <li><a href="/about">About Us</a></li>
            <li><a href="/contact">Contact</a></li>
            <li><a href="/privacy">Privacy Policy</a></li>
            <li><a href="/terms">Terms of Service</a></li>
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

