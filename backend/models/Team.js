const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, default: '' },
  attended: { type: Boolean, default: false },
  attendedAt: { type: Date }
});

const teamSchema = new mongoose.Schema({
  teamId: { type: String, required: true, unique: true },
  teamName: { type: String, required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  leader: {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' }
  },
  members: [memberSchema],
  allocatedProblem: { type: mongoose.Schema.Types.ObjectId, ref: 'ProblemStatement' },
  allocationReasoning: { type: String, default: '' },
  evaluationRound1: {
    score: { type: Number, default: 0 },
    comments: { type: String, default: '' },
    evaluated: { type: Boolean, default: false }
  },
  evaluationRound2: {
    score: { type: Number, default: 0 },
    comments: { type: String, default: '' },
    evaluated: { type: Boolean, default: false }
  }
}, { timestamps: true });

module.exports = mongoose.model('Team', teamSchema);
