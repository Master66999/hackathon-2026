const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  role: { type: String, enum: ['President', 'Vice President', 'Secretary', 'Treasurer', 'Member'], default: 'Member' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  joinDate: { type: Date, default: Date.now },
  avatar: { type: String, default: '' },
  engagementScore: { type: Number, default: 0 },
  badges: [{ type: String }],
  attendedEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Event' }],
  completedTasks: { type: Number, default: 0 },
  phone: { type: String, default: '' }
}, { timestamps: true });

// Auto-calc engagement score
memberSchema.pre('save', function(next) {
  this.engagementScore = Math.min(100,
    (this.attendedEvents.length * 10) + (this.completedTasks * 5)
  );
  next();
});

module.exports = mongoose.model('Member', memberSchema);
