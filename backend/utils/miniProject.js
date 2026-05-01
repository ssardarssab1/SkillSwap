const isMiniProjectConfigured = (miniProject) => {
  if (!miniProject) return false;
  const title = String(miniProject.title || '').trim();
  const description = String(miniProject.description || '').trim();
  const durationHours = Number(miniProject.durationHours || 0);
  return Boolean(title && description && durationHours > 0);
};

module.exports = {
  isMiniProjectConfigured
};
