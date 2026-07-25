import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import SleepBox from "@/pages/SleepBox";
import DashboardLayout from "@/components/DashboardLayout";
import Dashboard from "@/pages/Dashboard";
import Reports from "@/pages/Reports";
import Device from "@/pages/Device";
import Settings from "@/pages/Settings";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sleepbox" element={<SleepBox />} />
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/device" element={<Device />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
