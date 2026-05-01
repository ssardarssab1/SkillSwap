const requireRole = (allowedRoles) => {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, res, next) => {
    const role = req.user?.role;

    if (!role) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    if (!roles.includes(role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    return next();
  };
};

module.exports = { requireRole };