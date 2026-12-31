const mongoose = require('mongoose');
const { calculateCooperativeSplit } = require('../utils/split');

const splitSchema = new mongoose.Schema(
  {
    workerPayout: { type: Number, required: true, min: 0 },
    welfareFund: { type: Number, required: true, min: 0 },
    cooperativeOps: { type: Number, required: true, min: 0 },
    workerPct: { type: Number, default: 90 },
    welfarePct: { type: Number, default: 6 },
    opsPct: { type: Number, default: 4 },
  },
  { _id: false }
);

const statusEventSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    note: { type: String, default: '' },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    serviceName: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      required: [true, 'Service address is required'],
      trim: true,
    },
    scheduledFor: {
      type: Date,
      required: [true, 'Preferred date and time is required'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'in_progress', 'completed', 'declined', 'cancelled'],
      default: 'pending',
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Booking amount is required'],
      min: [1, 'Amount must be greater than zero'],
    },
    split: {
      type: splitSchema,
      required: true,
      default: () => calculateCooperativeSplit(0),
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid'],
      default: 'unpaid',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['none', 'upi_qr', 'cash'],
      default: 'none',
    },
    paymentReference: {
      type: String,
      trim: true,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    rating: {
      score: { type: Number, min: 1, max: 5 },
      review: { type: String, trim: true, default: '', maxlength: 500 },
      createdAt: { type: Date },
    },
    declinedBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    statusHistory: {
      type: [statusEventSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

bookingSchema.pre('validate', function ensureSplitAndCode(next) {
  if (this.amount !== undefined && this.amount !== null) {
    this.split = calculateCooperativeSplit(this.amount);
  }
  if (!this.bookingCode) {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const stamp = Date.now().toString().slice(-3);
    this.bookingCode = `GS-${stamp}${suffix}`;
  }
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);
