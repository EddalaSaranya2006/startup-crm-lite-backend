import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema(
  {
    /**
     * The name of the lead or contact person.
     * @type {String}
     */
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minLength: [2, 'Name must be at least 2 characters'],
      maxLength: [100, 'Name cannot exceed 100 characters'],
    },
    /**
     * The company that the lead belongs to or represents.
     * @type {String}
     */
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
    },
    /**
     * The contact email address of the lead. Must be properly formatted.
     * @type {String}
     */
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Email must be a valid email address',
      ],
    },
    /**
     * The contact phone number of the lead.
     * @type {String}
     */
    phone: {
      type: String,
      trim: true,
    },
    /**
     * The current status of the lead in the sales pipeline.
     * @type {String}
     */
    status: {
      type: String,
      enum: {
        values: ['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'],
        message: '{VALUE} is not a valid status',
      },
      default: 'New',
    },
    /**
     * The source channel from which the lead was acquired.
     * @type {String}
     */
    source: {
      type: String,
      enum: {
        values: ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Email Campaign', 'Other'],
        message: '{VALUE} is not a valid source',
      },
      default: 'Website',
    },
    /**
     * Additional notes, comments, or context regarding the lead.
     * @type {String}
     */
    notes: {
      type: String,
      maxLength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    /**
     * Financial value of the lead/deal.
     * @type {Number}
     */
    value: {
      type: Number,
      default: 0,
      min: [0, 'Value cannot be negative'],
    },
    /**
     * Reference to the User who created or is assigned to manage this lead.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required to link the lead to a user'],
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt fields
    toJSON: { virtuals: true }, // Ensure virtual fields are included in JSON output
    toObject: { virtuals: true },
  }
);

/**
 * Virtual field 'age'.
 * Calculates and returns the number of days since the lead was created.
 * Useful for analytics and tracking lead freshness.
 */
leadSchema.virtual('age').get(function () {
  if (!this.createdAt) return 0;
  
  const now = new Date();
  const created = new Date(this.createdAt);
  const diffTime = Math.abs(now - created);
  // Convert milliseconds to days and round down
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
});

// Indexes for query optimization
// Compound index on owner and status for fast dashboard filtering
leadSchema.index({ owner: 1, status: 1 });
// Index on email for fast lookups by email address
leadSchema.index({ email: 1 });

const Lead = mongoose.model('Lead', leadSchema);

export { leadSchema, Lead };
export default Lead;
