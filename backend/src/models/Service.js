import mongoose from 'mongoose';

export const SERVICE_ENVIRONMENTS = ['production', 'staging', 'development'];
export const SERVICE_STATUSES = ['operational', 'degraded', 'outage'];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name must be at most 80 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    environment: {
      type: String,
      enum: SERVICE_ENVIRONMENTS,
      default: 'production',
    },
    status: {
      type: String,
      enum: SERVICE_STATUSES,
      default: 'operational',
    },
    owner: {
      type: String,
      required: [true, 'Owner team or engineer is required'],
      trim: true,
      maxlength: [80, 'Owner must be at most 80 characters'],
    },
    repoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Description must be at most 400 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

serviceSchema.index({ status: 1, environment: 1 });

export const Service = mongoose.model('Service', serviceSchema);
