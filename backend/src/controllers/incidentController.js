import { Incident, INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { nextSequence } from '../models/Counter.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const SERVICE_POPULATE = { path: 'service', select: 'name slug environment status owner' };

export const listIncidents = asyncHandler(async (req, res) => {
  const {
    status,
    severity,
    serviceId,
    search,
    sort = 'newest',
    page = '1',
    limit = '20',
  } = req.query;

  const filter = {};
  if (status && INCIDENT_STATUSES.includes(status)) {
    filter.status = status;
  }
  if (severity && INCIDENT_SEVERITIES.includes(severity)) {
    filter.severity = severity;
  }
  if (serviceId && /^[a-f\d]{24}$/i.test(serviceId)) {
    filter.service = serviceId;
  }
  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { key: { $regex: escaped, $options: 'i' } },
      { title: { $regex: escaped, $options: 'i' } },
      { summary: { $regex: escaped, $options: 'i' } },
      { assignee: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    updated: { updatedAt: -1 },
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .populate(SERVICE_POPULATE)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum),
    Incident.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate(SERVICE_POPULATE);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }
  res.json({ success: true, data: incident });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { title, summary, serviceId, severity, assignee } = req.body;

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new AppError('Selected service was not found', 404);
  }

  const seq = await nextSequence('incident');
  const key = `INC-${seq}`;

  const incident = await Incident.create({
    key,
    title,
    summary,
    service: service._id,
    severity,
    status: 'open',
    assignee: assignee || 'Unassigned',
    createdBy: req.user._id,
    timeline: [
      {
        status: 'open',
        note: `Incident opened for ${service.name} (${severity} severity).`,
        authorName: req.user.name,
      },
    ],
  });

  // Escalate operational service status automatically for high/critical incidents
  if (severity === 'critical' && service.status !== 'outage') {
    service.status = 'outage';
    await service.save();
  } else if (severity === 'high' && service.status === 'operational') {
    service.status = 'degraded';
    await service.save();
  }

  const populated = await incident.populate(SERVICE_POPULATE);
  res.status(201).json({ success: true, data: populated });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const { title, summary, serviceId, severity, status, assignee, rootCause, note } = req.body;
  const previousStatus = incident.status;

  if (serviceId) {
    const service = await Service.findById(serviceId);
    if (!service) {
      throw new AppError('Selected service was not found', 404);
    }
    incident.service = service._id;
  }

  if (title !== undefined) incident.title = title;
  if (summary !== undefined) incident.summary = summary;
  if (severity !== undefined) incident.severity = severity;
  if (assignee !== undefined) incident.assignee = assignee || 'Unassigned';
  if (rootCause !== undefined) incident.rootCause = rootCause;

  if (status !== undefined) {
    incident.status = status;
    if (status === 'resolved' && previousStatus !== 'resolved') {
      incident.resolvedAt = new Date();
    } else if (status !== 'resolved' && previousStatus === 'resolved') {
      incident.resolvedAt = null;
    }
  }

  if (status !== undefined && status !== previousStatus) {
    incident.timeline.push({
      status,
      note:
        note?.trim() ||
        `Status changed from ${previousStatus} to ${status}.`,
      authorName: req.user.name,
    });
  } else if (note?.trim()) {
    incident.timeline.push({
      status: incident.status,
      note: note.trim(),
      authorName: req.user.name,
    });
  }

  await incident.save();
  const populated = await incident.populate(SERVICE_POPULATE);

  res.json({ success: true, data: populated });
});

export const addTimelineNote = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const { note, status } = req.body;
  const previousStatus = incident.status;
  const targetStatus = status || incident.status;

  if (status && status !== previousStatus) {
    incident.status = status;
    if (status === 'resolved') {
      incident.resolvedAt = new Date();
    } else if (previousStatus === 'resolved') {
      incident.resolvedAt = null;
    }
  }

  incident.timeline.push({
    status: targetStatus,
    note,
    authorName: req.user.name,
  });

  await incident.save();
  const populated = await incident.populate(SERVICE_POPULATE);
  res.status(201).json({ success: true, data: populated });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findByIdAndDelete(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }
  res.json({ success: true, message: 'Incident deleted' });
});
