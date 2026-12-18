import { Navigate, Route, Routes } from "react-router-dom";
import { MemberShell } from "./components/MemberShell";
import { RequireAuth } from "./components/RequireAuth";
import { Landing } from "./pages/Landing";
import { Checkout } from "./pages/Checkout";
import { Onboarding } from "./pages/Onboarding";
import { Dashboard } from "./pages/Dashboard";
import { Classroom } from "./pages/Classroom";
import { Learn } from "./pages/Learn";
import { Lesson } from "./pages/Lesson";
import { Tools } from "./pages/Tools";
import { Community } from "./pages/Community";
import { LiveEvents } from "./pages/LiveEvents";
import { Profile } from "./pages/Profile";
import { SignIn } from "./pages/SignIn";
import { SignUp } from "./pages/SignUp";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { Welcome } from "./pages/Welcome";
import { Privacy, Refunds, Terms } from "./pages/Legal";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/refunds" element={<Refunds />} />
      <Route
        path="/checkout"
        element={
          <RequireAuth send="signup">
            <Checkout />
          </RequireAuth>
        }
      />
      <Route
        path="/welcome"
        element={
          <RequireAuth>
            <Welcome />
          </RequireAuth>
        }
      />
      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Onboarding />
          </RequireAuth>
        }
      />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <MemberShell />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="learn" element={<Learn />} />
        <Route path="learn/:lessonId" element={<Lesson />} />
        <Route path="classroom" element={<Classroom />} />
        <Route path="tools" element={<Tools />} />
        <Route path="community" element={<Community />} />
        <Route path="live" element={<LiveEvents />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
