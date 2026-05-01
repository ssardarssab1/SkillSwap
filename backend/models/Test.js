const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    options: {
      type: [String],
      required: [true, 'options is required'],
      default: [],
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length > 0;
        },
        message: 'options must be a non-empty array'
      }
    },
    correctAnswer: {
      type: String,
      required: [true, 'correctAnswer is required'],
      trim: true,
      validate: {
        validator(value) {
          if (typeof value !== 'string' || !value.trim()) return false;
          return Array.isArray(this.options) && this.options.includes(value.trim());
        },
        message: 'correctAnswer must match one of the options'
      }
    }
  },
  { _id: true }
);

const testSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true, unique: true },
    title: { type: String, required: true, trim: true },
    miniProject: {
      _id: false,
      title: { type: String, trim: true },
      description: { type: String, trim: true },
      durationHours: { type: Number, min: 1 }
    },
    questions: {
      type: [questionSchema],
      required: [true, 'questions is required'],
      default: [],
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length > 0;
        },
        message: 'questions must be a non-empty array'
      }
    },
    passingMarks: { type: Number, required: true, min: 0, max: 100, default: 60 },
    timeLimitSeconds: { type: Number, min: 0, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
  },
  { timestamps: true }
);

testSchema.index({ createdBy: 1, courseId: 1 }, { unique: true });

testSchema.pre('validate', async function normalizeQuestions() {
  if (this.miniProject !== undefined && this.miniProject !== null) {
    const title = String(this.miniProject?.title ?? '').trim();
    const description = String(this.miniProject?.description ?? '').trim();
    const durationRaw = this.miniProject?.durationHours;
    const durationHours = durationRaw === '' || durationRaw === undefined || durationRaw === null
      ? undefined
      : Number(durationRaw);

    const configured = Boolean(title || description || durationHours);
    if (!configured) {
      this.miniProject = undefined;
    } else {
      this.miniProject = {
        title,
        description,
        durationHours
      };

      if (!title) this.invalidate('miniProject.title', 'miniProject.title is required');
      if (!description) this.invalidate('miniProject.description', 'miniProject.description is required');
      if (!Number.isFinite(durationHours) || durationHours <= 0) {
        this.invalidate('miniProject.durationHours', 'miniProject.durationHours must be a number greater than 0');
      }
    }
  }

  if (this.questions === undefined || this.questions === null) {
    return;
  }

  if (!Array.isArray(this.questions)) {
    this.invalidate('questions', 'questions must be an array');
    return;
  }

  const normalized = this.questions.map((raw, idx) => {
    const question = String(raw?.question ?? '').trim();
    const rawOptions = raw?.options;
    const options = Array.isArray(rawOptions)
      ? rawOptions.map((o) => String(o ?? '').trim()).filter(Boolean)
      : [];
    const correctAnswer = String(raw?.correctAnswer ?? '').trim();

    if (!question) this.invalidate(`questions.${idx}.question`, 'question is required');
    if (!Array.isArray(rawOptions)) {
      this.invalidate(`questions.${idx}.options`, 'options must be an array');
    } else if (options.length === 0) {
      this.invalidate(`questions.${idx}.options`, 'options must be a non-empty array');
    }
    if (!correctAnswer) this.invalidate(`questions.${idx}.correctAnswer`, 'correctAnswer is required');

    return { question, options, correctAnswer };
  });

  this.questions = normalized;
});

module.exports = mongoose.model('Test', testSchema);
