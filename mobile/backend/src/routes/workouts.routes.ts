import { Router } from 'express';
import { WorkoutsController } from '../controllers/workouts.controller';
import { authenticateUser, optionalAuth } from '../middleware/auth.middleware';

const router = Router();

// POST /api/workouts - Create/save a workout
router.post('/', authenticateUser, WorkoutsController.createWorkout);

// GET /api/workouts - List all workouts
router.get('/', optionalAuth, WorkoutsController.listWorkouts);

// GET /api/workouts/:id - Get single workout by ID
router.get('/:id', optionalAuth, WorkoutsController.getWorkout);

// PUT /api/workouts/:id - Update a workout
router.put('/:id', authenticateUser, WorkoutsController.updateWorkout);

// DELETE /api/workouts/:id - Delete a workout
router.delete('/:id', authenticateUser, WorkoutsController.deleteWorkout);

export default router;
