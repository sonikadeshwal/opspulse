import { Router } from 'express';
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validators/serviceValidators.js';

const router = Router();

router.use(requireAuth);
router.get('/', listServices);
router.get('/:id', getService);
router.post('/', validate(createServiceSchema), createService);
router.patch('/:id', validate(updateServiceSchema), updateService);
router.delete('/:id', deleteService);

export default router;
