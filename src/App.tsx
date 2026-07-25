import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import SleepBox from "@/pages/SleepBox";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sleepbox" element={<SleepBox />} />
      </Routes>
    </BrowserRouter>
  );
}
