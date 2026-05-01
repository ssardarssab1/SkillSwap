import { Navigate, Route, Routes, BrowserRouter as Router } from 'react-router-dom';
import Navbar from './Components/Navbar';
import Footer from './Components/Footer';
import Notifications from './Components/Notifications';
import Home from './Components/Home';
import About from './Components/About';
import Login from './Components/Login';
import Product from './Components/Product';
import Contact from './Components/Contact';
import Register from './Components/Register';
import Privacy from './Components/Privacy';
import Terms from './Components/Terms';
import MentorCourses from './Components/MentorCourses';
import CoursesLanding from './Components/CoursesLanding';
import CourseDetails from './Components/CourseDetails';
import CourseLearning from './Components/CourseLearning';
import TestPage from './Components/TestPage';
import MentorDirectory from './Components/MentorDirectory';
import MentorProfile from './Components/MentorProfile';
import Projects from './Components/Projects';
import ProjectUpload from './Components/ProjectUpload';
import ProjectDetails from './Components/ProjectDetails';
import MentorDashboard from './Components/MentorDashboard';
import StudentDashboard from './Components/StudentDashboard';
import ClientDashboard from './Components/ClientDashboard';
import ClientDashboardLayout from './Components/ClientDashboardLayout';
import ClientMessages from './Components/ClientMessages';
import ClientProjectsPage from './Components/ClientProjectsPage';
import ClientPaymentsPage from './Components/ClientPaymentsPage';
import ClientProfilePage from './Components/ClientProfilePage';
import RoleDashboard from './Components/RoleDashboard';
import EarnCertificate from './Components/EarnCertificate';
import SkillExchange from './Components/SkillExchange';
import ProtectedRoute from './Components/ProtectedRoute';
import ScrollToTop from './Components/ScrollToTop';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app">
        <ScrollToTop />
        <Navbar />
        <Notifications />

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/product" element={<Product />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/courses" element={<CoursesLanding />} />
          <Route path="/courses/:id" element={<CourseDetails />} />
          <Route path="/mentors" element={<MentorDirectory />} />
          <Route path="/mentors/:id" element={<MentorProfile />} />

          <Route
            path="/courses/:id/learn"
            element={
              <ProtectedRoute allowedRoles={['student', 'mentor']}>
                <CourseLearning />
              </ProtectedRoute>
            }
          />

          <Route
            path="/courses/:id/test"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <TestPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/courses/mentor"
            element={
              <ProtectedRoute allowedRoles={['mentor']}>
                <MentorCourses />
              </ProtectedRoute>
            }
          />
          <Route path="/projects" element={<Projects />} />

          <Route
            path="/projects/upload"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ProjectUpload />
              </ProtectedRoute>
            }
          />

          <Route
            path="/projects/:id"
            element={
              <ProtectedRoute allowedRoles={['client', 'mentor', 'student']}>
                <ProjectDetails />
              </ProtectedRoute>
            }
          />

          <Route path="/earn-certificate" element={<EarnCertificate />} />
          <Route path="/skill-exchange" element={<SkillExchange />} />
          <Route path="/dashboard" element={<RoleDashboard />} />

          <Route
            path="/student-dashboard"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mentor-dashboard"
            element={
              <ProtectedRoute allowedRoles={['mentor']}>
                <MentorDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/client-dashboard"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientDashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ClientDashboard />} />
            <Route path="projects" element={<ClientProjectsPage />} />
            <Route path="messages" element={<ClientMessages />} />
            <Route path="payments" element={<ClientPaymentsPage />} />
            <Route path="profile" element={<ClientProfilePage />} />
          </Route>

          <Route path="/client-messages" element={<Navigate to="/client-dashboard/messages" replace />} />
          <Route path="/client-projects" element={<Navigate to="/client-dashboard/projects" replace />} />
          <Route path="/client-payments" element={<Navigate to="/client-dashboard/payments" replace />} />
          <Route path="/client-profile" element={<Navigate to="/client-dashboard/profile" replace />} />
        </Routes>

        <Footer />
      </div>
    </Router>
  );
}

export default App;
