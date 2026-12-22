import { Router } from 'express';
import {
  addTimelineNote,
  createIncident,
  deleteIncident,
  getIncident,
  listIncidents,
  updateIncident,
} from '../controllers/incidentController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addTimelineNoteSchema,
  createIncidentSchema,
  updateIncidentSchema,
} from '../validators/incidentValidators.js';

const router = Router();

router.use(requireAuth);
router.get('/', listIncidents);
router.get('/:id', getIncident);
router.post('/', validate(createIncidentSchema), createIncident);
router.patch('/:id', validate(updateIncidentSchema), updateIncident);
router.post('/:id/timeline', validate(addTimelineNoteSchema), addTimelineNote);
router.delete('/:id', deleteIncident);

export default router;
