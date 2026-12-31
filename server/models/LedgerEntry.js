const mongoose = require('mongoose');
const { calculateCooperativeSplit } = require('../utils/split');

const ledgerEntrySchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
      index: true,
    },
    bookingCode: {
      type: String,
      required: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    workerPayout: {
      type: Number,
      required: true,
      min: 0,
    },
    welfareFund: {
      type: Number,
      required: true,
      min: 0,
    },
    cooperativeOps: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending_settlement'],
      default: 'paid',
    },
    paymentReference: {
      type: String,
      trim: true,
      default: '',
    },
    settledAt: {
      type: Date,
      default: Date.now,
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

ledgerEntrySchema.pre('validate', function enforceExactSplit(next) {
  const split = calculateCooperativeSplit(this.grossAmount);
  this.workerPayout = split.workerPayout;
  this.welfareFund = split.welfareFund;
  this.cooperativeOps = split.cooperativeOps;
  next();
});

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
