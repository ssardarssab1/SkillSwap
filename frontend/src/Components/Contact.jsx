import './Contact.css';

const Contact = () => {
  return (
    <div id="contact-section" className="contact">
      <h2>Contact Us</h2>
      <p>We would love to hear from you! Please fill out the form below to get in touch with us.</p>
      
      <form className="contact-form">
        <div className="form-group">
          <input type="text" placeholder="Your Name" required />
        </div>
        <div className="form-group">
          <input type="email" placeholder="Your Email" required />
        </div>
        <div className="form-group">
          <textarea placeholder="Your Message" rows="4" required></textarea>
        </div>
        <button type="submit" className="submit-button">Send Message</button>
      </form>
    </div>
  );
};

export default Contact;
