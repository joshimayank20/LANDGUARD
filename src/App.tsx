import { Routes, Route } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import Overview from "@/pages/Overview";
import RiskMap from "@/pages/RiskMap";
import RiskPrediction from "@/pages/RiskPrediction";
import WeatherMonitoring from "@/pages/WeatherMonitoring";
import HistoricalLandslides from "@/pages/HistoricalLandslides";
import IncidentReporting from "@/pages/IncidentReporting";
import RoadConnectivity from "@/pages/RoadConnectivity";
import AnalyticsReports from "@/pages/AnalyticsReports";
import AlertCentre from "@/pages/AlertCentre";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/NotFound";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Overview />} />
        <Route path="/map" element={<RiskMap />} />
        <Route path="/prediction" element={<RiskPrediction />} />
        <Route path="/weather" element={<WeatherMonitoring />} />
        <Route path="/history" element={<HistoricalLandslides />} />
        <Route path="/incidents" element={<IncidentReporting />} />
        <Route path="/roads" element={<RoadConnectivity />} />
        <Route path="/analytics" element={<AnalyticsReports />} />
        <Route path="/alerts" element={<AlertCentre />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
