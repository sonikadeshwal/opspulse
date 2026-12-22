import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'resolved'];

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: [600, 'Timeline note must be at most 600 characters'],
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [140, 'Title must be at most 140 characters'],
    },
    summary: {
      type: String,
      required: [true, 'Incident summary is required'],
      trim: true,
      maxlength: [1200, 'Summary must be at most 1200 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Affected service is required'],
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'open',
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: [80, 'Assignee must be at most 80 characters'],
      default: 'Unassigned',
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [1200, 'Root cause must be at most 1200 characters'],
      default: '',
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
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
        if (Array.isArray(ret.timeline)) {
          ret.timeline = ret.timeline.map((entry) => ({
            id: entry._id?.toString(),
            status: entry.status,
            note: entry.note,
            authorName: entry.authorName,
            createdAt: entry.createdAt,
          }));
        }
        return ret;
      },
    },
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });
incidentSchema.index({ title: 'text', summary: 'text', key: 'text' });

export const Incident = mongoose.model('Incident', incidentSchema);
