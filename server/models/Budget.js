import mongoose from 'mongoose';
import { BUDGET_CATEGORIES } from '../utils/constants.js';
import { minorToMajor } from '../utils/money.js';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Budget category is required'],
      enum: BUDGET_CATEGORIES,
    },
    limitMinor: {
      type: Number,
      required: [true, 'Budget limit is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 1,
        message: 'Budget limit must be a positive monetary value',
      },
    },
    month: {
      type: Number,
      required: [true, 'Month is required'],
      min: [1, 'Month must be between 1 and 12'],
      max: [12, 'Month must be between 1 and 12'],
      validate: {
        validator: Number.isInteger,
        message: 'Month must be an integer',
      },
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: [2000, 'Year must be 2000 or later'],
      max: [2100, 'Year must be 2100 or earlier'],
      validate: {
        validator: Number.isInteger,
        message: 'Year must be an integer',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.limit = minorToMajor(ret.limitMinor);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

budgetSchema.index({ userId: 1, category: 1, month: 1, year: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
