import { CLIENT_WORKFLOW_STEPS, getStatusStepIndex } from '../utils/statusUtils';
import './ProjectProgressTracker.css';

const ProjectProgressTracker = ({ project }) => {
  const currentIndex = getStatusStepIndex(project);

  return (
    <section className="details-section">
      <h2>Project Progress</h2>
      <div className="project-progress-tracker" aria-label="Project progress tracker">
        {CLIENT_WORKFLOW_STEPS.map((step, index) => {
          const state =
            index < currentIndex ? 'is-complete' : index === currentIndex ? 'is-current' : 'is-upcoming';

          return (
            <div key={step} className={`project-progress-step ${state}`}>
              <span className="project-progress-dot"></span>
              <span className="project-progress-label">{step}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ProjectProgressTracker;
