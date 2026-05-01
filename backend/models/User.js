const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },

  email: {
    type: String,
    required: true,
    unique: true
  },

  password: {
    type: String,
    required: true
  },

  role: {
    type: String,
    enum: ['student', 'mentor', 'client'],
    default: 'student'
  },

  expertise: {
    type: [String],
    default: []
  },

  bio: {
    type: String,
    default: ''
  },

  profileImage: {
    type: String,
    default: ''
  },

  experience: {
    type: String,
    default: ''
  }
});

module.exports = mongoose.model('User', userSchema);
