import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Login } from "./pages/Login";
import { ResetPassword } from "./pages/ResetPassword";
import { Dashboard } from "./pages/Dashboard";
import { Exercises } from "./pages/Exercises";
import { AddExercise } from "./pages/AddExercise";
import { EditExercise } from "./pages/EditExercise";
import { Users } from "./pages/Users";
import { ProtectedAdminRoute } from "./components/ProtectedAdminRoute";
import { AdminLayout } from "./components/AdminLayout";
import { Plans } from "./pages/Plans";
import { PlanEditor } from "./pages/PlanEditor";

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedAdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/exercises" element={<Exercises />} />
            <Route path="/add-exercise" element={<AddExercise />} />
            <Route path="/edit-exercise/:id" element={<EditExercise />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/plans/new" element={<PlanEditor />} />
            <Route path="/plans/edit/:id" element={<PlanEditor />} />
            <Route path="/users" element={<Users />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
