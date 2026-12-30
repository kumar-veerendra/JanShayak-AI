const mongoose = require('mongoose');
const { ISSUE_CATEGORIES } = require('../../constants/issueCategories');
const { REPORT_STATUS } = require('../../constants/reportStatus');

const reportSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Issue category is required'],
      enum: ISSUE_CATEGORIES,
      index: true
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: ''
    },
    voiceTranscript: {
      type: String,
      trim: true,
      maxlength: [1000, 'Voice transcript cannot exceed 1000 characters'],
      default: ''
    },
    image: {
      url: {
        type: String,
        required: [true, 'Report image URL is required']
      },
      publicId: {
        type: String,
        default: ''
      }
    },
    location: {
      latitude: {
        type: Number,
        required: [true, 'Latitude is required']
      },
      longitude: {
        type: Number,
        required: [true, 'Longitude is required']
      },
      address: {
        formattedAddress: { type: String, default: '' },
        city: { type: String, default: 'Kolkata' },
        state: { type: String, default: 'West Bengal' },
        country: { type: String, default: 'India' },
        postcode: { type: String, default: '' }
      },
      road: {
        name: { type: String, default: '' },
        roadTier: { type: String, default: '' },
        tierLabel: { type: String, default: '' },
        highwayType: { type: String, default: '' }
      }
    },
    reporter: {
      name: {
        type: String,
        trim: true,
        default: null
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: null
      },
      phone: {
        type: String,
        trim: true,
        default: null
      },
      isAnonymous: {
        type: Boolean,
        default: false
      }
    },
    status: {
      type: String,
      enum: Object.values(REPORT_STATUS),
      default: REPORT_STATUS.SUBMITTED,
      index: true
    },
    department: {
      id: { type: String, default: 'civic_control', index: true },
      name: { type: String, default: 'Municipal Central Control Room' },
      authority: { type: String, default: '' },
      email: { type: String, default: 'controlroom@kmcgov.in' },
      ccEmails: { type: [String], default: [] },
      phone: { type: String, default: '+913322861000' },
      assignedBy: { type: String, default: 'rule_based' },
      reason: { type: String, default: '' }
    },
    severity: {
      level: {
        type: String,
        enum: ['High', 'Medium', 'Low'],
        default: 'Medium',
        index: true
      },
      score: {
        type: Number,
        min: 0,
        max: 100,
        default: 50
      },
      method: {
        type: String,
        default: 'rule_based'
      },
      reasons: {
        type: [String],
        default: []
      }
    },
    escalation: {
      forwardedTo: {
        type: String,
        trim: true,
        default: null
      },
      officialRefNumber: {
        type: String,
        trim: true,
        default: null
      },
      forwardedAt: {
        type: Date,
        default: null
      },
      officialRemarks: {
        type: String,
        trim: true,
        default: null
      },
      resolvedAt: {
        type: Date,
        default: null
      }
    },
    duplicateOf: {
      type: String,
      trim: true,
      default: null,
      index: true
    },
    duplicateCount: {
      type: Number,
      default: 0
    },
    resolutionVerification: {
      afterImageUrl: {
        type: String,
        default: null
      },
      citizenStatus: {
        type: String,
        enum: ['pending', 'confirmed', 'reopened'],
        default: 'pending'
      },
      citizenComment: {
        type: String,
        trim: true,
        maxlength: [500, 'Verification comment cannot exceed 500 characters'],
        default: null
      },
      verifiedAt: {
        type: Date,
        default: null
      },
      reopenedCount: {
        type: Number,
        default: 0
      }
    },
    aiAnalysis: {
      predictedCategory: { type: String, default: null },
      confidence: { type: Number, default: 0 },
      topCategories: [
        {
          category: { type: String },
          confidence: { type: Number }
        }
      ],
      detectedLanguage: { type: String, default: 'unknown' },
      modalitiesUsed: { type: [String], default: [] },
      detectedObjects: [
        {
          label: { type: String },
          count: { type: Number },
          maxConfidence: { type: Number }
        }
      ],
      reasons: { type: [String], default: [] },
      modelInfo: {
        vision: { type: String, default: null },
        detector: { type: String, default: null },
        text: { type: String, default: null }
      },
      adminDecision: {
        type: String,
        enum: ['pending', 'accepted', 'overridden'],
        default: 'pending'
      },
      finalCategory: { type: String, default: null },
      overrideReason: { type: String, default: null },
      latencyMs: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes for efficient query filtering & priority sorting
reportSchema.index({ status: 1, category: 1, createdAt: -1 });
reportSchema.index({ 'department.id': 1, 'severity.level': 1, createdAt: -1 });
reportSchema.index({ 'severity.score': -1, createdAt: -1 });

const Report = mongoose.model('Report', reportSchema);

module.exports = Report;
