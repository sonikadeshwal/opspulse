import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardSummary = asyncHandler(async (_req, res) => {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    serviceStatusAgg,
    incidentStatusAgg,
    openSeverityAgg,
    mttrAgg,
    trendAgg,
    recentIncidents,
    services,
  ] = await Promise.all([
    Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $in: ['open', 'investigating'] } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
      {
        $project: {
          resolutionMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgMs: { $avg: '$resolutionMs' },
          resolvedCount: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Incident.find()
      .populate({ path: 'service', select: 'name slug environment status' })
      .sort({ createdAt: -1 })
      .limit(6),
    Service.find().sort({ name: 1 }),
  ]);

  const toMap = (rows, keys) => {
    const out = {};
    for (const k of keys) out[k] = 0;
    for (const row of rows) {
      if (row._id in out) out[row._id] = row.count;
    }
    return out;
  };

  const serviceCounts = toMap(serviceStatusAgg, ['operational', 'degraded', 'outage']);
  const incidentCounts = toMap(incidentStatusAgg, ['open', 'investigating', 'resolved']);
  const openBySeverity = toMap(openSeverityAgg, ['critical', 'high', 'medium', 'low']);

  const avgResolutionMinutes = mttrAgg[0]
    ? Math.max(1, Math.round(mttrAgg[0].avgMs / 60000))
    : 0;

  // Fill every day in the last 7 days so the chart has zero gaps
  const trendMap = new Map(trendAgg.map((t) => [t._id, t.count]));
  const trend7Days = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const isoDay = d.toISOString().slice(0, 10);
    trend7Days.push({
      date: isoDay,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      count: trendMap.get(isoDay) || 0,
    });
  }

  res.json({
    success: true,
    data: {
      services: {
        total: services.length,
        ...serviceCounts,
      },
      incidents: {
        total: incidentCounts.open + incidentCounts.investigating + incidentCounts.resolved,
        active: incidentCounts.open + incidentCounts.investigating,
        ...incidentCounts,
        openBySeverity,
        avgResolutionMinutes,
      },
      trend7Days,
      recentIncidents,
      serviceSnapshot: services,
    },
  });
});

export const getPublicStatusBoard = asyncHandler(async (_req, res) => {
  const [services, activeIncidents, recentResolved] = await Promise.all([
    Service.find().select('name slug environment status owner description updatedAt').sort({ name: 1 }),
    Incident.find({ status: { $in: ['open', 'investigating'] } })
      .populate({ path: 'service', select: 'name environment' })
      .select('key title summary severity status createdAt updatedAt timeline')
      .sort({ createdAt: -1 }),
    Incident.find({ status: 'resolved' })
      .populate({ path: 'service', select: 'name environment' })
      .select('key title severity status rootCause createdAt resolvedAt')
      .sort({ resolvedAt: -1 })
      .limit(5),
  ]);

  let overallStatus = 'operational';
  if (services.some((s) => s.status === 'outage')) {
    overallStatus = 'outage';
  } else if (services.some((s) => s.status === 'degraded')) {
    overallStatus = 'degraded';
  }

  res.json({
    success: true,
    data: {
      overallStatus,
      services,
      activeIncidents,
      recentResolved,
      updatedAt: new Date().toISOString(),
    },
  });
});
