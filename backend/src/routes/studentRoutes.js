import express from 'express'
import { authenticate } from '../middleware/authMiddleware.js'
import {
  bookTeacherSession,
  createGroupMessage,
  createStudyGroup,
  deleteNotification,
  downloadStudentResource,
  generateQuiz,
  getAchievements,
  getAnalytics,
  getDashboard,
  getGroupMessages,
  getNotifications,
  getQuiz,
  getQuizzes,
  getStudentResourcePdfFile,
  getStudentResources,
  getStudyGroups,
  getTeacherSessions,
  getTeachers,
  markAllNotificationsRead,
  submitQuiz,
  toggleStudentResourceStar,
  updateGroupMembership,
  updateNotification,
  updateRevisionTask,
  regeneratePlan,
  uploadStudentResource,
} from '../controllers/studentController.js'

const router = express.Router()

router.use(authenticate)

router.get('/dashboard', getDashboard)
router.post('/revision-plan/regenerate', regeneratePlan)
router.patch('/revision-plan/:id', updateRevisionTask)

router.get('/quizzes', getQuizzes)
router.post('/quizzes/generate', generateQuiz)
router.get('/quizzes/:id', getQuiz)
router.post('/quizzes/:id/submit', submitQuiz)

router.get('/teachers', getTeachers)
router.get('/teachers/sessions', getTeacherSessions)
router.post('/teachers/book', bookTeacherSession)

router.get('/study-groups', getStudyGroups)
router.post('/study-groups', createStudyGroup)
router.patch('/study-groups/:id/membership', updateGroupMembership)
router.get('/study-groups/:id/messages', getGroupMessages)
router.post('/study-groups/:id/messages', createGroupMessage)

router.get('/analytics', getAnalytics)
router.get('/resources', getStudentResources)
router.post('/resources', uploadStudentResource)
router.patch('/resources/:id/star', toggleStudentResourceStar)
router.get('/resources/:id/download', downloadStudentResource)
router.get('/resources/:id/file', getStudentResourcePdfFile)
router.get('/achievements', getAchievements)
router.get('/notifications', getNotifications)
router.patch('/notifications/read-all', markAllNotificationsRead)
router.patch('/notifications/:id', updateNotification)
router.delete('/notifications/:id', deleteNotification)

export default router
