import { Service } from '../models/Service.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const listServices = asyncHandler(async (req, res) => {
  const { environment, status, search } = req.query;
  const filter = {};

  if (environment && ['production', 'staging', 'development'].includes(environment)) {
    filter.environment = environment;
  }
  if (status && ['operational', 'degraded', 'outage'].includes(status)) {
    filter.status = status;
  }
  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { owner: { $regex: escaped, $options: 'i' } },
      { slug: { $regex: escaped, $options: 'i' } },
    ];
  }

  const services = await Service.find(filter).sort({ name: 1 });

  // Attach open incident counts in a single MongoDB aggregation query
  const counts = await Incident.aggregate([
    { $match: { status: { $in: ['open', 'investigating'] } } },
    { $group: { _id: '$service', openIncidents: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.openIncidents]));

  const data = services.map((service) => ({
    ...service.toJSON(),
    openIncidents: countMap.get(service._id.toString()) || 0,
  }));

  res.json({ success: true, data });
});

export const getService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const openIncidents = await Incident.countDocuments({
    service: service._id,
    status: { $in: ['open', 'investigating'] },
  });

  res.json({
    success: true,
    data: { ...service.toJSON(), openIncidents },
  });
});

export const createService = asyncHandler(async (req, res) => {
  const { name, environment, status, owner, repoUrl, description } = req.body;
  const slug = toSlug(name);

  if (!slug) {
    throw new AppError('Service name must contain letters or numbers', 400);
  }

  const existing = await Service.findOne({ slug });
  if (existing) {
    throw new AppError(`A service named "${name}" already exists`, 409);
  }

  const service = await Service.create({
    name,
    slug,
    environment,
    status,
    owner,
    repoUrl,
    description,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: { ...service.toJSON(), openIncidents: 0 },
  });
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const updates = { ...req.body };
  if (updates.name && updates.name !== service.name) {
    const newSlug = toSlug(updates.name);
    if (!newSlug) {
      throw new AppError('Service name must contain letters or numbers', 400);
    }
    const existing = await Service.findOne({ slug: newSlug, _id: { $ne: service._id } });
    if (existing) {
      throw new AppError(`A service named "${updates.name}" already exists`, 409);
    }
    updates.slug = newSlug;
  }

  Object.assign(service, updates);
  await service.save();

  const openIncidents = await Incident.countDocuments({
    service: service._id,
    status: { $in: ['open', 'investigating'] },
  });

  res.json({
    success: true,
    data: { ...service.toJSON(), openIncidents },
  });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const linkedIncidents = await Incident.countDocuments({ service: service._id });
  if (linkedIncidents > 0) {
    throw new AppError(
      `Cannot delete "${service.name}" while ${linkedIncidents} incident(s) reference it. Delete those incidents first.`,
      409
    );
  }

  await service.deleteOne();
  res.json({ success: true, message: 'Service deleted' });
});
