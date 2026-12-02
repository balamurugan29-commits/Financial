import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { CURRENCIES, DATE_FORMATS, THEMES } from '../utils/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    emailVerificationExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    currency: {
      type: String,
      enum: Object.keys(CURRENCIES),
      default: 'INR',
    },
    dateFormat: {
      type: String,
      enum: DATE_FORMATS,
      default: 'DD/MM/YYYY',
    },
    theme: {
      type: String,
      enum: THEMES,
      default: 'light',
    },
    notifications: {
      budgetAlerts: { type: Boolean, default: true },
      weeklySummary: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.emailVerificationTokenHash;
        delete ret.emailVerificationExpiresAt;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function hashPasswordIfModified(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model('User', userSchema);
