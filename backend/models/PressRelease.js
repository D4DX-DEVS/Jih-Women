const mongoose = require('mongoose');
const { localized } = require('./common');

/**
 * A press release as shown on the Press Releases page: a newspaper cutting and an
 * optional title, nothing more. Listed newest first.
 */
const pressReleaseSchema = new mongoose.Schema(
  {
    title: localized({ maxlength: 400 }),
    image: { type: String, trim: true, required: [true, 'The news cutting is required'] },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

pressReleaseSchema.index({ published: 1, createdAt: -1 });

module.exports = mongoose.model('PressRelease', pressReleaseSchema);
