const Joi = require('joi');
const { ISSUE_CATEGORIES } = require('../../constants/issueCategories');
const { REPORT_STATUS } = require('../../constants/reportStatus');

const createReportSchema = Joi.object({
  category: Joi.string()
    .valid(...ISSUE_CATEGORIES)
    .required()
    .messages({
      'any.only': 'Category must be one of the supported civic issue categories',
      'any.required': 'Category is required'
    }),
  latitude: Joi.number()
    .min(-90)
    .max(90)
    .required()
    .messages({
      'number.base': 'Latitude must be a valid number',
      'any.required': 'Latitude coordinate is required'
    }),
  longitude: Joi.number()
    .min(-180)
    .max(180)
    .required()
    .messages({
      'number.base': 'Longitude must be a valid number',
      'any.required': 'Longitude coordinate is required'
    }),
  description: Joi.string()
    .max(1000)
    .allow('', null)
    .optional(),
  voiceTranscript: Joi.string()
    .max(1000)
    .allow('', null)
    .optional(),
  reporterName: Joi.string()
    .max(100)
    .allow('', null)
    .optional(),
  reporterEmail: Joi.string()
    .email()
    .max(150)
    .allow('', null)
    .optional(),
  reporterPhone: Joi.string()
    .max(20)
    .allow('', null)
    .optional(),
  roadName: Joi.string()
    .max(150)
    .allow('', null)
    .optional(),
  roadTier: Joi.string()
    .valid('national_highway', 'state_highway', 'municipal_road', 'local_gully', '')
    .allow(null)
    .optional(),
  roadTierLabel: Joi.string()
    .max(80)
    .allow('', null)
    .optional(),
  highwayType: Joi.string()
    .max(40)
    .allow('', null)
    .optional(),
  preUploadedImageUrl: Joi.string()
    .uri({ scheme: ['https'] })
    .max(500)
    .allow('', null)
    .optional(),
  preUploadedPublicId: Joi.string()
    .max(200)
    .allow('', null)
    .optional(),
  isAnonymous: Joi.boolean()
    .optional()
});

const updateStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...Object.values(REPORT_STATUS))
    .required()
    .messages({
      'any.only': `Status must be one of: ${Object.values(REPORT_STATUS).join(', ')}`,
      'any.required': 'Status is required'
    }),
  forwardedTo: Joi.string().max(200).allow('', null).optional(),
  officialRefNumber: Joi.string().max(100).allow('', null).optional(),
  officialRemarks: Joi.string().max(1000).allow('', null).optional(),
  afterImageUrl: Joi.string().allow('', null).optional()
});

const verifyResolutionSchema = Joi.object({
  action: Joi.string()
    .valid('confirmed', 'reopened')
    .required()
    .messages({
      'any.only': 'Verification action must be either "confirmed" or "reopened"',
      'any.required': 'Verification action is required'
    }),
  comment: Joi.string().max(500).allow('', null).optional()
});

const aiReviewSchema = Joi.object({
  decision: Joi.string()
    .valid('accepted', 'overridden')
    .required(),
  finalCategory: Joi.string()
    .valid(...ISSUE_CATEGORIES)
    .optional(),
  overrideReason: Joi.string().max(500).allow('', null).optional()
});

module.exports = {
  createReportSchema,
  updateStatusSchema,
  verifyResolutionSchema,
  aiReviewSchema
};
