import mongoose from 'mongoose';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/constants.js';
import { minorToMajor } from '../utils/money.js';

const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Transaction type is required'],
    },
    amountMinor: {
      type: Number,
      required: [true, 'Amount is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 1,
        message: 'Amount must be a positive monetary value in minor units',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ALL_CATEGORIES,
      validate: {
        validator(v) {
          if (this.type === 'income') return INCOME_CATEGORIES.includes(v);
          if (this.type === 'expense') return EXPENSE_CATEGORIES.includes(v);
          return false;
        },
        message: 'Category does not match transaction type',
      },
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [1, 'Description is required'],
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    date: {
      type: Date,
      required: [true, 'Transaction date is required'],
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'Card',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.amount = minorToMajor(ret.amountMinor);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1, date: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
