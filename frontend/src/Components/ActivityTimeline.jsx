import './ActivityTimeline.css';

const ActivityTimeline = ({ timeline = [], activityLog = [] }) => {
  const items = [];

  (timeline || []).forEach((event, idx) => {
    items.push({
      key: `timeline-${idx}-${event?.date || ''}`,
      timestamp: event?.date,
      title: event?.event || 'Project update',
      description: '',
      source: 'timeline',
    });
  });

  (activityLog || []).forEach((activity, idx) => {
    items.push({
      key: `activity-${idx}-${activity?.timestamp || ''}`,
      timestamp: activity?.timestamp,
      title: activity?.action || 'Activity',
      description: activity?.description || '',
      source: 'activity',
    });
  });

  const sorted = items
    .filter((i) => i.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  if (sorted.length === 0) {
    return null;
  }

  return (
    <section className="details-section">
      <h2>Activity Timeline</h2>
      <div className="activity-timeline" aria-label="Project activity timeline">
        {sorted.map((item) => (
          <div key={item.key} className="timeline-row">
            <div className="timeline-dot" aria-hidden="true" />
            <div className="timeline-content">
              <div className="timeline-top">
                <div className="timeline-title">{item.title}</div>
                <div className="timeline-time">{new Date(item.timestamp).toLocaleString()}</div>
              </div>
              {item.description ? <div className="timeline-desc">{item.description}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ActivityTimeline;
