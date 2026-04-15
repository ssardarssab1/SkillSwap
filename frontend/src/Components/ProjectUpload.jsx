import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import './ProjectUpload.css';

const ProjectUpload = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    skills: '',
    deadline: '',
    budget: '',
    companyName: ''
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const payload = {
        title: formData.title,
        description: formData.description,
        skills: formData.skills.split(',').map(skill => skill.trim()).filter(Boolean),
        deadline: formData.deadline,
        budget: formData.budget,
        companyName: formData.companyName
      };

      await api.post('/api/projects', payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      alert('Project uploaded successfully!');
      navigate('/client-dashboard');
    } catch (error) {
      console.error(error);
      alert('Failed to upload project. Please try again.');
    }
  };

  return (
    <div className="project-upload-container">
      <div className="upload-card">
        <div className="upload-header">
          <div>
            <h2>Upload New Project</h2>
            <p className="upload-subtitle">Fill in the details to post your project</p>
          </div>
          <div className="upload-steps">
            <span className="status-badge status-uploaded">Uploaded</span>
            <span className="status-badge status-assigned">Assigned</span>
            <span className="status-badge status-in-progress">In Progress</span>
            <span className="status-badge status-under-review">Under Review</span>
            <span className="status-badge status-approved">Approved</span>
            <span className="status-badge status-awaiting-payment">Awaiting Payment</span>
            <span className="status-badge status-completed">Completed</span>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="upload-form">
          <div className="form-group">
            <label>Project Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Enter project title"
              required
            />
          </div>

          <div className="form-group">
            <label>Company/Client Name *</label>
            <input
              type="text"
              name="companyName"
              value={formData.companyName}
              onChange={handleChange}
              placeholder="Your company name"
              required
            />
          </div>

          <div className="form-group">
            <label>Project Description *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe your project requirements..."
              rows="6"
              required
            />
          </div>

          <div className="form-group">
            <label>Required Skills *</label>
            <input
              type="text"
              name="skills"
              value={formData.skills}
              onChange={handleChange}
              placeholder="e.g., React, Node.js, MongoDB (comma-separated)"
              required
            />
            <small>Enter skills separated by commas</small>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Deadline *</label>
              <input
                type="date"
                name="deadline"
                value={formData.deadline}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Budget (Optional)</label>
              <input
                type="text"
                name="budget"
                value={formData.budget}
                onChange={handleChange}
                placeholder="e.g., $5000"
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" onClick={() => navigate('/projects')} className="cancel-btn">
              Cancel
            </button>
            <button type="submit" className="submit-btn">
              <i className="fas fa-upload"></i> Upload Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectUpload;

