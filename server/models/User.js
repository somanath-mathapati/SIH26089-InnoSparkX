const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { isValidUpiId, isBcryptHash, normalizeEmail } = require('../utils/split');

const SALT_ROUNDS = 10;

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
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      set: normalizeEmail,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['customer', 'worker', 'admin'],
      default: 'customer',
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    skills: {
      type: [String],
      default: [],
    },
    upiId: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidUpiId,
        message: 'UPI ID must look like name@bank (or be left blank)',
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    monthlyGoalJobs: {
      type: Number,
      default: 10,
      min: 1,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function hashPasswordOnSave(next) {
  if (this.isModified('email') && this.email) {
    this.email = normalizeEmail(this.email);
  }
  if (typeof this.upiId === 'string') {
    this.upiId = this.upiId.trim();
  }
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  if (isBcryptHash(this.password)) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (err) {
    return next(err);
  }
});

async function hashUpdateFields(next) {
  const update = this.getUpdate();
  if (!update) return next();

  const scopes = [update];
  if (update.$set && typeof update.$set === 'object') {
    scopes.push(update.$set);
  }

  try {
    for (const scope of scopes) {
      if (typeof scope.email === 'string') {
        scope.email = normalizeEmail(scope.email);
      }
      if (typeof scope.upiId === 'string') {
        scope.upiId = scope.upiId.trim();
      }
      if (scope.password && !isBcryptHash(scope.password)) {
        const salt = await bcrypt.genSalt(SALT_ROUNDS);
        scope.password = await bcrypt.hash(scope.password, salt);
      }
    }
    this.setUpdate(update);
    return next();
  } catch (err) {
    return next(err);
  }
}

userSchema.pre('findOneAndUpdate', hashUpdateFields);
userSchema.pre('updateOne', hashUpdateFields);
userSchema.pre('updateMany', hashUpdateFields);

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!candidatePassword || !this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
