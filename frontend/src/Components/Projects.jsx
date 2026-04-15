import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CLIENT_WORKFLOW_STEPS, getStatusClass, getStatusStepIndex } from '../utils/statusUtils';
import './Projects.css';

// Mock data - replace with API calls later
const mockProjects = [
  {
    id: 1,
    title: 'E-commerce Website Development',
    description: 'Build a full-stack e-commerce platform with payment integration',
    skills: ['React', 'Node.js', 'MongoDB'],
    deadline: '2024-06-30',
    budget: '$5000',
    status: 'Open',
    uploadedBy: 'Tech Corp',
    uploadDate: '2024-01-15'
  },
  {
    id: 2,
    title: 'Mobile App UI/UX Design',
    description: 'Design intuitive user interface for fitness tracking mobile app',
    skills: ['Figma', 'UI/UX', 'Mobile Design'],
    deadline: '2024-05-20',
    budget: '$3000',
    status: 'Open',
    uploadedBy: 'FitLife Inc',
    uploadDate: '2024-01-18'
  },
  {
    id: 3,
    title: 'Data Analysis Dashboard',
    description: 'Create interactive dashboard for sales data visualization',
    skills: ['Python', 'Data Analysis', 'Tableau'],
    deadline: '2024-07-15',
    budget: '$4000',
    status: 'Assigned',
    uploadedBy: 'Analytics Co',
    uploadDate: '2024-01-10'
  }
];

const Projects = () => {
  const [projects] = useState(mockProjects);
  const [filter, setFilter] = useState('All');

  const filteredProjects = filter === 'All' 
    ? projects 
    : projects.filter(p => p.status === filter);
  const workflowSteps = CLIENT_WORKFLOW_STEPS;

  return (
    <div className="projects-portal">
      <div className="projects-header">
        <div className="header-content">
          <h1>Project Portal</h1>
          <p>Browse available projects and find opportunities to apply your skills</p>
        </div>
        <Link to="/projects/upload" className="upload-project-btn">
          <i className="fas fa-plus"></i> Upload Project
        </Link>
      </div>

      <div className="projects-filters">
        <button 
          className={filter === 'All' ? 'active' : ''} 
          onClick={() => setFilter('All')}
        >
          All Projects
        </button>
        <button 
          className={filter === 'Open' ? 'active' : ''} 
          onClick={() => setFilter('Open')}
        >
          Open
        </button>
        <button 
          className={filter === 'Assigned' ? 'active' : ''} 
          onClick={() => setFilter('Assigned')}
        >
          Assigned
        </button>
        <button 
          className={filter === 'Completed' ? 'active' : ''} 
          onClick={() => setFilter('Completed')}
        >
          Completed
        </button>
      </div>

      <div className="projects-grid">
        {filteredProjects.map(project => (
          <div key={project.id} className="project-card">
            <div className={`status-badge ${getStatusClass(project.status)}`}>
              {project.status}
            </div>
            
            <h3>{project.title}</h3>
            <p className="project-description">{project.description}</p>
            
            <div className="project-skills">
              {project.skills.map(skill => (
                <span key={skill} className="skill-tag">{skill}</span>
              ))}
            </div>
            
            <div className="project-meta">
              <div className="meta-item">
                <i className="fas fa-calendar"></i>
                <span>Deadline: {project.deadline}</span>
              </div>
              <div className="meta-item">
                <i className="fas fa-dollar-sign"></i>
                <span>{project.budget}</span>
              </div>
              <div className="meta-item">
                <i className="fas fa-user"></i>
                <span>{project.uploadedBy}</span>
              </div>
            </div>

            <div className="project-timeline" aria-label="Project workflow">
              {workflowSteps.map((step, idx) => {
                const currentIndex = getStatusStepIndex(project);
                const state =
                  idx < currentIndex ? 'is-complete' : idx === currentIndex ? 'is-current' : 'is-upcoming';
                return (
                  <div key={step} className={`timeline-step ${state}`}>
                    <span className="step-dot"></span>
                    <span className="step-label">{step}</span>
                  </div>
                );
              })}
            </div>
            
            <Link to={`/projects/${project.id}`} className="view-details-btn">
              View Details
            </Link>
          </div>
        ))}
      </div>

      {filteredProjects.length === 0 && (
        <div className="no-projects">
          <i className="fas fa-inbox"></i>
          <p>No projects found with status: {filter}</p>
        </div>
      )}
    </div>
  );
};

export default Projects;

