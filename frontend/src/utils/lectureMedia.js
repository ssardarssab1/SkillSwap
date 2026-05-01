export const isYouTubeUrl = (value) => {
  const url = String(value || '').trim();
  return url.includes('youtube.com') || url.includes('youtu.be');
};

export const toYouTubeEmbedUrl = (value) => {
  const url = String(value || '').trim();
  if (!isYouTubeUrl(url)) return '';

  try {
    const u = new URL(url);

    // youtu.be/<id>
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : '';
    }

    // youtube.com/embed/<id>
    if (u.pathname.startsWith('/embed/')) {
      const id = u.pathname.split('/embed/')[1]?.split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : '';
    }

    // youtube.com/shorts/<id>
    if (u.pathname.startsWith('/shorts/')) {
      const id = u.pathname.split('/shorts/')[1]?.split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : '';
    }

    // youtube.com/live/<id>
    if (u.pathname.startsWith('/live/')) {
      const id = u.pathname.split('/live/')[1]?.split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : '';
    }

    // youtube.com/watch?v=<id>
    const id = u.searchParams.get('v');
    return id ? `https://www.youtube.com/embed/${id}` : '';
  } catch (_e) {
    return '';
  }
};

const withTokenQuery = (url, token) => {
  if (!url) return '';
  if (!token) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}token=${encodeURIComponent(token)}`;
};

const toAbsoluteUrl = (url, apiBaseUrl) => {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  if (!apiBaseUrl) return raw;
  if (raw.startsWith('/')) return `${apiBaseUrl}${raw}`;
  return `${apiBaseUrl}/${raw}`;
};

export const normalizeLecture = (lecture, { token, apiBaseUrl } = {}) => {
  const rawVideoUrl = String(lecture?.videoUrl || '').trim();

  // Only one source is ever set:
  // - YouTube -> videoUrl
  // - Upload/internal/external file -> videoFileUrl
  if (!rawVideoUrl) {
    return {
      ...lecture,
      videoType: 'None',
      videoUrl: '',
      videoFileUrl: ''
    };
  }

  if (isYouTubeUrl(rawVideoUrl)) {
    return {
      ...lecture,
      videoType: 'YouTube',
      videoUrl: rawVideoUrl,
      videoFileUrl: ''
    };
  }

  const absolute = toAbsoluteUrl(rawVideoUrl, apiBaseUrl);
  return {
    ...lecture,
    videoType: 'Upload',
    videoUrl: '',
    videoFileUrl: withTokenQuery(absolute, token)
  };
};

export const normalizeCourseLectures = (course, { token, apiBaseUrl } = {}) => {
  if (!course) return course;
  const lectures = Array.isArray(course.lectures) ? course.lectures : [];
  return {
    ...course,
    lectures: lectures.map((l) => normalizeLecture(l, { token, apiBaseUrl }))
  };
};
