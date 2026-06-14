const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  date: { type: Date, required: true },
  location: { type: String, default: 'Club Hall' },
  type: { type: String, enum: ['Meeting', 'Workshop', 'Social', 'Competition', 'Other'], default: 'Meeting' },
  status: { type: String, enum: ['upcoming', 'ongoing', 'completed', 'cancelled'], default: 'upcoming' },
  attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
  maxCapacity: { type: Number, default: 50 },
  qrCode: { type: String, default: '' },
  organizer: { type: String, default: 'Club Admin' }
}, { timestamps: true });

// Virtual: attendance count
eventSchema.virtual('attendanceCount').get(function() {
  return this.attendees ? this.attendees.length : 0;
});

eventSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Event', eventSchema);
