import './ActivityTimeline.css';

const ActivityTimeline = ({ timeline = [], activityLog = [] }) => {
  const items = [];

  const resolveVariant = (title, description) => {
    const haystack = `${title || ''} ${description || ''}`.toLowerCase();

    if (/(fail|failed|error|cancel|blocked)/.test(haystack)) return 'error';
    if (/(revision|revisions|required|requested|reject)/.test(haystack)) return 'warning';
    if (/(approve|approved|confirm|confirmed|complete|completed|paid|payment)/.test(haystack)) return 'success';
    return 'info';
  };

  const resolveIcon = (variant) => {
    switch (variant) {
      case 'success':
        return '✓';
      case 'warning':
        return '⚠';
      case 'error':
        return '✕';
      default:
        return 'ℹ';
    }
  };

  (timeline || []).forEach((event, idx) => {
    const title = event?.event || 'Project update';
    const description = '';
    items.push({
      key: `timeline-${idx}-${event?.date || ''}`,
      timestamp: event?.date,
      title,
      description,
      source: 'timeline',
      variant: resolveVariant(title, description),
    });
  });

  (activityLog || []).forEach((activity, idx) => {
    const title = activity?.action || 'Activity';
    const description = activity?.description || '';
    items.push({
      key: `activity-${idx}-${activity?.timestamp || ''}`,
      timestamp: activity?.timestamp,
      title,
      description,
      source: 'activity',
      variant: resolveVariant(title, description),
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
          <div key={item.key} className={`timeline-item is-${item.variant}`}>
            <div className="timeline-gutter" aria-hidden="true">
              <div className={`timeline-marker is-${item.variant}`}>
                {resolveIcon(item.variant)}
              </div>
            </div>
            <div className="timeline-card">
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
