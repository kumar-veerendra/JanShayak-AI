const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema(
  {
    priority: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 1
    },
    role: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    minSeverity: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Low'
    }
  },
  { _id: false }
);

const departmentSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      index: true,
      trim: true,
      lowercase: true
    },
    name: {
      type: String,
      required: [true, 'Department name is required'],
      trim: true
    },
    authority: {
      type: String,
      trim: true,
      default: 'Municipal Corporation'
    },
    email: {
      type: String,
      required: [true, 'Primary department email is required'],
      trim: true,
      lowercase: true
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    pincodes: {
      type: [String],
      default: [],
      index: true
    },
    localities: {
      type: [String],
      default: [],
      index: true
    },
    categories: {
      type: [String],
      default: [],
      index: true
    },
    keywords: {
      type: [String],
      default: []
    },
    roadTiers: {
      type: [String],
      default: []
    },
    contacts: {
      type: [contactSchema],
      default: []
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// MongoDB allows at most one array field per compound multikey index
departmentSchema.index({ isActive: 1, pincodes: 1 });
departmentSchema.index({ isActive: 1, localities: 1 });
departmentSchema.index({ isActive: 1, categories: 1 });

const Department = mongoose.model('Department', departmentSchema);

module.exports = Department;
