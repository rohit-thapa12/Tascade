import { Router } from 'express';
import * as projects from '../controllers/projectController.js';
import { requireAuth, requireCsrf } from '../middleware/auth.js';

export const projectRoutes = Router();

projectRoutes.use(requireAuth, requireCsrf);
projectRoutes.get('/', projects.listProjects);
projectRoutes.post('/', projects.createProject);
projectRoutes.patch('/:id', projects.updateProject);
projectRoutes.delete('/:id', projects.deleteProject);
